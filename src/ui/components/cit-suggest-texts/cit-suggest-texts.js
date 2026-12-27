import Symbiote from '@symbiotejs/symbiote';
import { getCountText } from '../../../iso/getCountText.js';
import { runLimited } from '../../../iso/runLimited.js';
import { getMetaUpdate } from '../../getMetaUpdate.js';
import { requestDescription } from '../../requestDescription.js';
import '../cit-preview/cit-preview.js';
import '../cit-tags/cit-tags.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const REQUESTS_AT_ONCE = 3;
const PICTURE_SIZE = 150;

/**
 * @typedef {Object} SuggestedTexts
 * @property {string} imgPath
 * @property {'' | 'waiting' | 'running' | 'ready' | 'failed'} state - empty if the work was stopped before it
 * @property {string} error
 * @property {string} alt
 * @property {string[]} tags - new ones for this image
 * @property {boolean} isChosen
 */

/** @type {Record<SuggestedTexts['state'], string>} */
const STATE_TEXTS = {
  '': 'Not asked',
  waiting: 'Waiting',
  running: 'Asking...',
  ready: '',
  failed: '',
};

/** Suggested descriptions and tags of several images, only the chosen ones are saved */
export class SuggestTexts extends Symbiote {

  /** @type {SuggestedTexts[]} */
  #items = [];

  /** @type {CollectionId} */
  #libraryId;

  /** Tags of the collection
   * @type {Set<string>} */
  #knownTags = new Set();

  /**
   * While the service is being asked
   * @type {AbortController | null}
   */
  #work = null;

  init$ = {
    subject: '',
    rows: [],
    areAllChosen: false,
    hasReady: false,
    note: '',
    cancelText: '',
    canAskAgain: false,
    saveText: '',
    canSave: false,

    onAllChange: (e) => {
      this.#items.forEach((item) => {
        item.isChosen = item.state === 'ready' && e.target.checked;
      });
      this.#update();
    },

    onRowChange: (e) => {
      if (e.target.type === 'checkbox') {
        this.#getItem(e.target).isChosen = e.target.checked;
        this.#update();
      }
    },

    onRowInput: (e) => {
      if (e.target.matches('textarea')) {
        this.#getItem(e.target).alt = e.target.value;
      }
    },

    onTagRemove: (/** @type {string} */ name, /** @type {HTMLElement} */ el) => {
      let item = this.#getItem(el);
      item.tags = item.tags.filter((tag) => tag !== name);
      this.#update();
    },

    onAskAgain: () => {
      this.#ask();
    },

    onSave: () => {
      let images = this.$['^images'];
      let update = Object.assign({}, ...this.#chosen.map(({ imgPath, alt, tags }) => getMetaUpdate(images, [imgPath], {
        // An empty text does not remove the old description
        alt: alt.replace(/\s+/g, ' ').trim() || undefined,
        addedTags: tags,
      })));
      if (Object.keys(update).length) {
        this.$['^saveMeta'](update, false);
      }
      this.ref.dialog.close();
    },

    onCancel: () => {
      if (this.#work) {
        this.#stop();
      } else {
        this.ref.dialog.close();
      }
    },

    onEscape: (e) => {
      if (this.#work) {
        e.preventDefault();
        this.#stop();
      }
    },

    onClose: () => {
      // The event is late, the window can be open again
      if (!this.ref.dialog.open) {
        this.#reset();
      }
    },
  };

  /** @returns {SuggestedTexts[]} */
  get #chosen() {
    return this.#items.filter(({ imgPath, isChosen }) => isChosen && Object.hasOwn(this.$['^images'], imgPath));
  }

  /** @param {HTMLElement} el */
  #getItem(el) {
    let { id } = /** @type {any} */ (el.closest('cit-suggest-row')).$;
    return this.#items.find(({ imgPath }) => imgPath === id);
  }

  #reset() {
    this.#stop();
    this.#items = [];
    this.$.rows = [];
  }

  #stop() {
    this.#work?.abort();
    this.#work = null;
    this.#items.forEach((item) => {
      if (item.state === 'waiting' || item.state === 'running') {
        item.state = '';
      }
    });
    this.#update();
  }

  async #ask() {
    let work = new AbortController();
    let libraryId = this.#libraryId;
    let items = this.#items.filter(({ state }) => state !== 'ready');
    this.#work = work;
    items.forEach((item) => {
      item.state = 'waiting';
    });
    this.#update();
    await runLimited(items, REQUESTS_AT_ONCE, async (item) => {
      if (work.signal.aborted) {
        return;
      }
      item.state = 'running';
      this.#update();
      /** @type {Partial<SuggestedTexts>} */
      let result;
      try {
        result = {
          ...await requestDescription(libraryId, item.imgPath),
          state: 'ready',
          isChosen: !this.$['^images'][item.imgPath]?.alt,
        };
      } catch (error) {
        result = {
          state: 'failed',
          error: error.message,
        };
      }
      if (work.signal.aborted) {
        return;
      }
      Object.assign(item, result);
      if (result.error && !this.#items.some(({ state }) => state === 'ready')) {
        // The other images would have the same problem
        this.#stop();
      }
      this.#update();
    });
    if (this.#work === work) {
      this.#work = null;
      this.#update();
    }
  }

  #getNote() {
    let ready = this.#items.filter(({ state }) => state === 'ready').length;
    let failed = this.#items.find(({ state }) => state === 'failed');
    if (this.#work) {
      return `Ready ${ready} of ${this.#items.length}`;
    }
    let count = this.#items.length - ready;
    return count ? `Without a suggestion: ${count}${failed ? `. ${failed.error}` : ''}` : '';
  }

  /** @param {SuggestedTexts} item */
  #getRow({ imgPath, state, error, alt, tags, isChosen }) {
    /** @type {CloudImageDescriptor | undefined} */
    let image = this.$['^images'][imgPath];
    let isReady = state === 'ready';
    return {
      id: imgPath,
      name: imgPath.split('/').pop(),
      content: [
        imgPath,
      ],
      size: PICTURE_SIZE,
      isReady,
      isChosen,
      alt,
      tags: tags.map((name) => ({
        name,
        hint: '',
        isNew: !this.#knownTags.has(name),
      })),
      oldAlt: isReady && image?.alt || '',
      oldTags: isReady && image?.tags?.join(', ') || '',
      stateText: STATE_TEXTS[state],
      error: state === 'failed' ? error : '',
    };
  }

  #update() {
    let ready = this.#items.filter(({ state }) => state === 'ready');
    let count = this.#items.filter(({ isChosen }) => isChosen).length;
    this.$.rows = this.#items.map((item) => this.#getRow(item));
    this.$.hasReady = ready.length > 0;
    this.$.areAllChosen = ready.length > 0 && count === ready.length;
    this.$.note = this.#getNote();
    this.$.cancelText = this.#work ? 'Stop' : 'Cancel';
    this.$.canAskAgain = !this.#work && ready.length < this.#items.length;
    this.$.canSave = !this.#work && count > 0;
    this.$.saveText = count ? `Save ${getCountText(count, 'image')}` : 'Save';
  }

  /** @param {string[]} imgPaths */
  open(imgPaths) {
    this.#reset();
    this.#libraryId = this.$['^libraryId'];
    this.#knownTags = new Set(Object.values(this.$['^images']).flatMap(({ tags = [] }) => tags));
    this.#items = imgPaths.map((imgPath) => ({
      imgPath,
      state: 'waiting',
      error: '',
      alt: '',
      tags: [],
      isChosen: false,
    }));
    this.$.subject = getCountText(imgPaths.length, 'image');
    this.ref.dialog.showModal();
    this.#ask();
  }
}

SuggestTexts.rootStyles = styles;
SuggestTexts.template = template;

SuggestTexts.reg('cit-suggest-texts');
