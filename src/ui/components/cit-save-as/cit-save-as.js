import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { getCountText } from '../../../iso/getCountText.js';
import { configs } from '../../../node/CFG.js';
import { icon } from '../../icon.js';
import { formatSize } from '../../getFacts.js';
import { canSaveType, getMimeType, hasQuality } from '../../renderEdits.js';
import { withFreeNames } from '../../uploadPlan.js';
import '../cit-setting-list/cit-setting-list.js';

const FORMATS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'avif',
];

/** Characters that have another meaning in a path or are refused by Windows */
const REFUSED_NAME = /[\\/:*?"<>|]|^\.|^$/;

const DEFAULT_QUALITY = 90;

/**
 * @typedef {Object} SaveOptions
 * @property {string} folder - with a slash at the end
 * @property {string} name - without the extension
 * @property {string} format - extension, another one is used if the collection does not have it
 * @property {number} [quality]
 * @property {number} [count] - of the images, several ones get numbers
 * @property {boolean} [canChooseFolder]
 * @property {(type: string) => boolean} [isCopy] - the files of this type are saved as they are, without a quality
 * @property {(imgPaths: string[], quality: number) => void} onSave
 * @property {string[]} [originals] - images that can get the picture as a new version
 * @property {{ width?: number, height?: number }} [picture]
 * @property {(imgPath: string, quality: number) => void} [onVersionSave]
 */

/** Name and format of new images that are made from the opened one or by the AI tools */
export class SaveAs extends Symbiote {

  /** @type {SaveOptions} */
  #options;

  #values = {
    folder: '',
    name: '',
    format: '',
    quality: 0,
  };

  /** Path of the image that gets a new version, empty for a new image */
  #original = '';

  init$ = {
    title: '',
    folderName: '',
    /** @type {{ id: string, name: string, isChosen: boolean }[]} */
    targets: [],
    hasTargets: false,
    isVersion: false,
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    settings: [],
    note: '',
    canSave: false,

    onSetting: (/** @type {string} */ id, /** @type {any} */ value) => {
      Object.assign(this.#values, {
        [id]: value,
      });
      this.#update();
    },

    onTargetChange: (e) => {
      this.#original = e.target.closest('cit-save-target').$.id;
      this.#update();
    },

    onKeyDown: (e) => {
      if (e.key === 'Enter' && e.target.matches('input[type="text"]')) {
        e.preventDefault();
        this.$.onSave();
      }
    },

    onSave: () => {
      if (!this.$.canSave) {
        return;
      }
      this.ref.dialog.close();
      let { quality } = this.#values;
      if (this.#original) {
        this.#options.onVersionSave(this.#original, quality);
      } else {
        this.#options.onSave(this.#getFreePaths(), quality);
      }
    },

    onCancel: () => {
      this.ref.dialog.close();
    },
  };

  /** @returns {string[]} */
  get #imgPaths() {
    let { folder, name, format } = this.#values;
    let { count = 1 } = this.#options;
    return Array.from({
      length: count,
    }, (_, i) => `${folder}${name}${count > 1 ? `-${i + 1}` : ''}.${format}`);
  }

  /** @returns {Record<string, string>} names by paths, also of the opened folder that has no images yet */
  get #folders() {
    /** @type {string[]} */
    let paths = [];
    let add = (/** @type {import('../../getFolderTree.js').FolderNode} */ { path, folders }) => {
      paths.push(path);
      folders.forEach(add);
    };
    let tree = this.$['^folderTree'];
    add(tree);
    return Object.fromEntries([...new Set([...paths, this.#options.folder])].map((path) => [
      path,
      path === tree.path ? tree.name : path.replace(tree.path, '').slice(0, -1),
    ]));
  }

  /** @returns {string[]} */
  get #formats() {
    let { imgTypes } = configs[this.$['APP/collectionIndex']];
    let formats = FORMATS.filter((format) => imgTypes.includes(format) && canSaveType(getMimeType(format)));
    return formats.includes('jpg') ? formats.filter((format) => format !== 'jpeg') : formats;
  }

  #getFreePaths() {
    return withFreeNames(this.#imgPaths.map((imgPath) => ({
      imgPath,
      file: null,
    })), this.$['^getTakenPaths']()).map(({ imgPath }) => imgPath);
  }

  /**
   * @param {string} type
   * @returns {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} empty for a file that is saved as it is
   */
  #getQuality(type) {
    return hasQuality(type) && !this.#options.isCopy?.(type) ? [
      {
        id: 'quality',
        name: 'Quality',
        control: 'range',
        min: 1,
        max: 100,
        step: 1,
        value: this.#values.quality,
      },
    ] : [];
  }

  #showVersion() {
    let { picture, isCopy } = this.#options;
    let type = getMimeType(this.#original);
    let canSave = Boolean(type) && (canSaveType(type) || Boolean(isCopy?.(type)));
    /** @type {CloudImageDescriptor} */
    let image = this.$['^images'][this.#original];
    let smallerText = picture.width < Number(image.width) ? `The new picture is smaller: ${formatSize(picture)} instead of ${formatSize(image)}.` : '';
    this.$.settings = canSave ? this.#getQuality(type) : [];
    this.$.note = canSave ? smallerText : `This browser can not save ${image.srcFormat} files.`;
    this.$.canSave = canSave;
  }

  #update() {
    let { originals = [] } = this.#options;
    this.$.hasTargets = originals.length > 0;
    this.$.isVersion = Boolean(this.#original);
    this.$.targets = originals.length ? ['', ...originals].map((id) => ({
      id,
      name: id ? `New version of ${id.split('/').pop()}` : 'New image',
      isChosen: id === this.#original,
    })) : [];
    if (this.#original) {
      this.#showVersion();
      return;
    }
    let { folder, name, format } = this.#values;
    let { count = 1, canChooseFolder } = this.#options;
    let isTaken = !REFUSED_NAME.test(name) && String(this.#getFreePaths()) !== String(this.#imgPaths);
    this.$.settings = [
      ...canChooseFolder ? [
        /** @type {const} */ ({
          id: 'folder',
          name: 'Folder',
          control: 'select',
          options: this.#folders,
          value: folder,
        }),
      ] : [],
      {
        id: 'name',
        name: 'Name',
        control: 'text',
        value: name,
      },
      {
        id: 'format',
        name: 'Format',
        control: 'select',
        options: Object.fromEntries(this.#formats.map((item) => [item, item.toUpperCase()])),
        value: format,
      },
      ...this.#getQuality(getMimeType(format)),
    ];
    this.$.folderName = this.#folders[folder];
    this.$.note = !isTaken ? '' : count > 1 ? 'This folder already has images with these names.' : 'This folder already has an image with this name.';
    this.$.canSave = !isTaken && !REFUSED_NAME.test(name);
  }

  /** @param {SaveOptions} options */
  open(options) {
    let formats = this.#formats;
    if (!formats.length) {
      this.$['^message'] = '🔴 This browser can not save the image types of this collection.';
      return;
    }
    let { folder, name, format, quality = DEFAULT_QUALITY, count = 1 } = options;
    this.#options = options;
    this.#original = '';
    this.#values = {
      folder,
      name,
      format: formats.includes(format) ? format : formats[0],
      quality,
    };
    if (count === 1) {
      this.#values.name = this.#getFreePaths()[0].slice(folder.length, -this.#values.format.length - 1);
    }
    this.$.title = count === 1 ? 'New image' : getCountText(count, 'new image');
    this.#update();
    this.ref.dialog.showModal();
    /** @type {HTMLInputElement} */ (this.querySelector('input[type="text"]')).select();
  }
}

SaveAs.rootStyles = css`
cit-save-as {
  position: absolute;

  dialog {
    width: 360px;

    > div {
      display: grid;
      gap: var(--gap-mid);
      padding: 14px 16px;
    }
  }

  [targets] {
    display: grid;
    gap: var(--gap-mid);
    padding-bottom: var(--gap-min);

    &[hidden] {
      display: none;
    }

    label {
      display: flex;
      align-items: center;
      gap: var(--gap-mid);
      min-height: 20px;
      cursor: pointer;
    }
  }

  [info] {
    font-size: var(--text-min);
    line-height: 16px;
    color: var(--color-quiet);

    &[hidden] {
      display: none;
    }
  }

  [note] {
    font-size: var(--text-min);
    line-height: 16px;
    color: var(--color-warning);

    &:empty {
      display: none;
    }
  }
}
`;

SaveAs.template = html`
<dialog window ref="dialog" ${{onkeydown: 'onKeyDown'}}>
  <header>
    <div ${{'@hidden': 'isVersion'}}>{{title}} in <b>{{folderName}}</b></div>
    <div ${{'@hidden': '!isVersion'}}>New version</div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div>
    <div targets itemize="targets" item-tag="cit-save-target" ${{'@hidden': '!hasTargets', onchange: 'onTargetChange'}}>
      <template>
        <label><input type="radio" name="cit-save-target" ${{checked: 'isChosen'}}>{{name}}</label>
      </template>
    </div>
    <cit-setting-list ${{'$.settings': 'settings', '$.onChange': 'onSetting'}}></cit-setting-list>
    <div note ${{textContent: 'note'}}></div>
    <div info ${{'@hidden': '!isVersion'}}>The current picture stays in the list of old versions. Published pages show it until their links are updated.</div>
  </div>
  <footer>
    <button ${{onclick: 'onCancel'}}>Cancel</button>
    <button accent ${{'@disabled': '!canSave', onclick: 'onSave'}}>Save</button>
  </footer>
</dialog>
`;

SaveAs.reg('cit-save-as');
