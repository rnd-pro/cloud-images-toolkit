import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { configs } from '../../../node/CFG.js';
import { icon } from '../../icon.js';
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

/** Name and format of a new image that is made from the opened one */
export class SaveAs extends Symbiote {

  #folder = '';

  #values = {
    name: '',
    format: '',
    quality: 0,
  };

  init$ = {
    folderName: '',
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

    onKeyDown: (e) => {
      if (e.key === 'Enter' && e.target.matches('input')) {
        e.preventDefault();
        this.$.onSave();
      }
    },

    onSave: () => {
      if (this.$.canSave) {
        this.ref.dialog.close();
        this.$['^onEditsSaveAs'](this.#imgPath, this.#values.quality);
      }
    },

    onCancel: () => {
      this.ref.dialog.close();
    },
  };

  get #imgPath() {
    return `${this.#folder}${this.#values.name}.${this.#values.format}`;
  }

  /** @returns {string[]} */
  get #formats() {
    let { imgTypes } = configs[this.$['APP/collectionIndex']];
    let formats = FORMATS.filter((format) => imgTypes.includes(format) && canSaveType(getMimeType(format)));
    return formats.includes('jpg') ? formats.filter((format) => format !== 'jpeg') : formats;
  }

  /** @param {string} imgPath */
  #getFreePath(imgPath) {
    return withFreeNames([
      {
        imgPath,
        file: null,
      },
    ], this.$['^getTakenPaths']())[0].imgPath;
  }

  #update() {
    let { name, format, quality } = this.#values;
    let isTaken = !REFUSED_NAME.test(name) && this.#getFreePath(this.#imgPath) !== this.#imgPath;
    this.$.settings = [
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
      ...hasQuality(getMimeType(format)) ? [
        /** @type {const} */ ({
          id: 'quality',
          name: 'Quality',
          control: 'range',
          min: 1,
          max: 100,
          step: 1,
          value: quality,
        }),
      ] : [],
    ];
    this.$.note = isTaken ? 'This folder already has an image with this name.' : '';
    this.$.canSave = !isTaken && !REFUSED_NAME.test(name);
  }

  /**
   * @param {string} imgPath - of the edited image
   * @param {number} quality
   */
  open(imgPath, quality) {
    let formats = this.#formats;
    if (!formats.length) {
      this.$['^message'] = '🔴 This browser can not save the image types of this collection.';
      return;
    }
    let nameStart = imgPath.lastIndexOf('/') + 1;
    let extensionStart = imgPath.lastIndexOf('.');
    let format = imgPath.slice(extensionStart + 1).toLowerCase();
    this.#folder = imgPath.slice(0, nameStart);
    this.#values = {
      name: `${imgPath.slice(nameStart, extensionStart)}-edited`,
      format: formats.includes(format) ? format : formats[0],
      quality,
    };
    this.#values.name = this.#getFreePath(this.#imgPath).slice(nameStart, -this.#values.format.length - 1);
    this.$.folderName = this.#folder.split('/').at(-2);
    this.#update();
    this.ref.dialog.showModal();
    this.querySelector('input').select();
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
    <div>New image in <b>{{folderName}}</b></div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div>
    <cit-setting-list ${{'$.settings': 'settings', '$.onChange': 'onSetting'}}></cit-setting-list>
    <div note ${{textContent: 'note'}}></div>
  </div>
  <footer>
    <button ${{onclick: 'onCancel'}}>Cancel</button>
    <button accent ${{'@disabled': '!canSave', onclick: 'onSave'}}>Save</button>
  </footer>
</dialog>
`;

SaveAs.reg('cit-save-as');
