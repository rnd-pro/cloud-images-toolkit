import Symbiote from '@symbiotejs/symbiote';
import { getCountText } from '../../../iso/getCountText.js';
import { PART_NAMES, fitRatio, getEditedParts, getFirstParts, pasteEdits } from '../../copiedEdits.js';
import { getNames } from '../../deleteQuestions.js';
import { getEditsText } from '../../imageEdits.js';
import { loadSource } from '../../loadPicture.js';
import { MarkPictures } from '../../MarkPictures.js';
import { prepareEdits } from '../../prepareEdits.js';
import { canSaveType, getMimeType } from '../../renderEdits.js';
import { saveImages } from '../../saveImages.js';
import { SmallResults } from '../../SmallResults.js';
import '../cit-image-grid/cit-image-grid.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** Large photos need much memory */
const SAVING_LIMIT = 2;

/**
 * Sizes of the tiles for a small number of images
 * @type {Record<number, number>}
 */
const TILE_SIZES = {
  1: 420,
  2: 420,
  3: 280,
};
const TILE_SIZE = 208;

/** @typedef {import('../../SmallResults.js').EditedSource} EditedSource */

/** @param {string} imgPath */
let getName = (imgPath) => imgPath.split('/').pop();

/** Results of the copied edits for several images, nothing is changed before "Save" */
export class PasteEdits extends Symbiote {

  /** @type {import('../../copiedEdits.js').CopiedEdits} */
  #copied;

  /**
   * As they are now
   * @type {EditedSource[]}
   */
  #images = [];

  /**
   * With the pasted edits
   * @type {Map<string, EditedSource & { isChanged: boolean }>}
   */
  #results = new Map();

  /** @type {((edits: EditedSource['edits']) => void) | null} */
  #onPaste = null;

  /** @type {SmallResults | null} */
  #pictures = null;

  #marks = new MarkPictures((cdnId) => this.$['^getMarkSource'](cdnId));

  /**
   * While the images are being saved
   * @type {AbortController | null}
   */
  #saving = null;

  #skippedNote = '';

  init$ = {
    name: '',
    target: '',
    /** @type {{ id: import('../../copiedEdits.js').EditPart, name: string, isChosen: boolean }[]} */
    parts: [],
    /** The saved images have these parts already */
    isLocked: false,
    note: '',
    cancelText: '',
    saveText: '',
    canSave: false,
    isOne: false,

    // For the grid
    /** @type {import('../../getGridItems.js').GridItem[]} */
    gridItems: [],
    /** @type {string[]} */
    selection: [],
    /** @type {Map<string, ActivityTask>} */
    tasks: new Map(),
    folder: '',
    tileSize: TILE_SIZE,
    getPreview: (/** @type {string} */ imgPath) => {
      let result = this.#results.get(imgPath);
      return result && this.#pictures?.get(result) || '';
    },

    onPartChange: (e) => {
      let { id } = e.target.closest('cit-edit-part').$;
      this.$.parts = this.$.parts.map((part) => part.id === id ? {
        ...part,
        isChosen: e.target.checked,
      } : part);
      this.#paste();
    },

    onSave: () => {
      if (this.#onPaste) {
        let [{ edits }] = this.#results.values();
        this.#onPaste(edits);
        this.ref.dialog.close();
      } else {
        this.#save();
      }
    },

    onCancel: () => {
      if (this.#saving) {
        this.#saving.abort();
        this.#update();
      } else {
        this.ref.dialog.close();
      }
    },

    onEscape: (e) => {
      if (this.#saving) {
        e.preventDefault();
        this.$.onCancel();
      }
    },

    onClose: () => {
      // The event is late, the window can be open again
      if (this.ref.dialog.open) {
        return;
      }
      if (this.#saving) {
        this.#saving.abort();
      } else {
        this.#reset();
      }
    },
  };

  get #left() {
    return [...this.#results.values()].filter(({ imgPath, isChanged }) => isChanged && !this.#hasState('done', imgPath));
  }

  /**
   * @param {ActivityState} state
   * @param {string} imgPath
   */
  #hasState(state, imgPath) {
    return this.$.tasks.get(imgPath)?.state === state;
  }

  #reset() {
    this.#pictures?.destroy();
    this.#pictures = null;
    this.#marks.clear();
    this.#images = [];
    this.#results.clear();
    this.$.tasks = new Map();
    this.$.gridItems = [];
  }

  /** The chosen parts are changed */
  #paste() {
    let parts = this.$.parts.filter(({ isChosen }) => isChosen).map(({ id }) => id);
    this.#results = new Map(this.#images.map((image) => {
      let edits = pasteEdits(image.edits, this.#copied.edits, parts);
      return [image.imgPath, {
        ...image,
        edits,
        isChanged: getEditsText(edits) !== getEditsText(image.edits),
      }];
    }));
    this.#update();
  }

  #getNote() {
    /** @type {ActivityTask[]} */
    let tasks = [...this.$.tasks.values()];
    let failed = tasks.filter(({ state }) => state === 'failed');
    if (this.#saving?.signal.aborted) {
      return 'Stopping...';
    }
    if (this.#saving) {
      let isOver = ({ state }) => state === 'done' || state === 'failed';
      return `Saved ${tasks.filter(isOver).length} of ${tasks.length}`;
    }
    if (failed.length) {
      return `Not saved (${getNames(failed.map(({ imgPath }) => getName(imgPath)))}): ${failed[0].error}`;
    }
    return this.#skippedNote;
  }

  #update() {
    let count = this.#left.length;
    let isSaving = Boolean(this.#saving);
    this.$.isLocked = isSaving || [...this.$.tasks.values()].some(({ state }) => state === 'done');
    this.$.canSave = !isSaving && count > 0;
    this.$.saveText = this.#onPaste ? 'Paste' : count ? `Save ${getCountText(count, 'image')}` : 'Save';
    this.$.cancelText = isSaving ? 'Stop' : 'Cancel';
    this.$.note = this.#getNote();
    this.$.gridItems = [...this.#results.values()].map(({ imgPath, isChanged }) => ({
      id: imgPath,
      name: getName(imgPath),
      isFolder: false,
      content: [
        imgPath,
      ],
      newPaths: [],
      count: this.#hasState('done', imgPath) ? 'Saved' : isChanged ? '' : 'No changes',
    }));
  }

  /** @param {EditedSource} image */
  async #prepare(image) {
    let picture = await loadSource(image, this.#saving.signal);
    try {
      return await prepareEdits({
        ...image,
        picture,
        edits: fitRatio(image.edits, {
          width: picture.naturalWidth,
          height: picture.naturalHeight,
        }),
        markPicture: await this.#marks.get(image.edits.mark),
      });
    } finally {
      URL.revokeObjectURL(picture.src);
    }
  }

  async #save() {
    let images = this.#left;
    this.#saving = new AbortController();
    await saveImages(images, {
      limit: SAVING_LIMIT,
      signal: this.#saving.signal,
      ask: this.$['^ask'],
      prepare: (image) => this.#prepare(image),
      onState: ({ imgPath }, state, error) => {
        this.$.tasks.set(imgPath, {
          imgPath,
          type: 'upload',
          state,
          time: 0,
          error,
        });
        this.#update();
      },
    });
    this.#saving = null;
    // The work was stopped before them
    this.$.tasks = new Map([...this.$.tasks].filter(([, { state }]) => state !== 'waiting'));
    let count = [...this.$.tasks.values()].filter(({ state }) => state === 'done').length;
    if (this.ref.dialog.open && this.#left.length) {
      this.#update();
      return;
    }
    this.$['^message'] = `The edits are pasted to ${getCountText(count, 'image')}.`;
    if (this.ref.dialog.open) {
      this.ref.dialog.close();
    } else {
      this.#reset();
    }
  }

  /**
   * @param {import('../../copiedEdits.js').CopiedEdits} copied
   * @param {EditedSource[]} images
   * @param {((edits: EditedSource['edits']) => void) | null} onPaste - for the editor, the images are saved without it
   */
  open(copied, images, onPaste) {
    if (this.#saving) {
      return;
    }
    let canSave = ({ imgPath }) => {
      let type = getMimeType(imgPath);
      return Boolean(onPaste) || Boolean(type) && canSaveType(type);
    };
    let skipped = images.filter((image) => !canSave(image)).map(({ imgPath }) => getName(imgPath));
    let skippedNote = skipped.length ? `Skipped: ${getNames(skipped)}. This browser can not save ${skipped.length === 1 ? 'its format' : 'their formats'}.` : '';
    if (skipped.length === images.length) {
      this.$['^message'] = skippedNote;
      return;
    }
    this.#reset();
    this.#copied = copied;
    this.#images = images.filter(canSave);
    this.#onPaste = onPaste;
    this.#skippedNote = skippedNote;
    this.#pictures = new SmallResults(this.#marks, () => this.notify('gridItems'));
    let { length } = this.#images;
    let chosen = getFirstParts(copied.edits);
    this.$.name = getName(copied.imgPath);
    this.$.target = length === 1 ? getName(this.#images[0].imgPath) : getCountText(length, 'image');
    this.$.isOne = length === 1;
    this.$.tileSize = TILE_SIZES[length] || TILE_SIZE;
    this.$.parts = getEditedParts(copied.edits).map((id) => ({
      id,
      name: PART_NAMES[id],
      isChosen: chosen.includes(id),
    }));
    this.#paste();
    this.ref.dialog.showModal();
    // The window takes its height from the grid
    this.notify('gridItems');
  }

  renderCallback() {
    window.addEventListener('beforeunload', (e) => {
      if (this.#saving) {
        e.preventDefault();
      }
    });
  }
}

PasteEdits.rootStyles = styles;
PasteEdits.template = template;

PasteEdits.reg('cit-paste-edits');
