import Symbiote from '@symbiotejs/symbiote';
import { formatSize } from '../../getFacts.js';
import { MAX_ANGLE, NO_EDITS, getChangedEdits, getFrame, getRatioKey, getResultArea, getTurnedSize, mirror, setRatio, swapSides, turn } from '../../imageEdits.js';
import { initBlocks } from '../../initBlocks.js';
import { canSaveType, getMimeType, hasQuality } from '../../renderEdits.js';
import '../cit-facts/cit-facts.js';
import '../cit-setting-list/cit-setting-list.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** @typedef {import('../../imageEdits.js').FullEdits} FullEdits */

/** The value of the button for the proportions of the picture */
const ORIGINAL = 'original';

/** Settings of the chosen tool, instead of the details of the opened image */
export class EditPanel extends Symbiote {

  init$ = {
    isLocked: true,
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    angleSettings: [],
    /** @type {import('../../getFacts.js').Fact[]} */
    sizeFacts: [],
    canReset: false,

    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    fileSettings: [],
    hasQuality: false,
    fileNote: '',

    onRatioClick: (e) => {
      let ratio = e.target.getAttribute('ratio');
      if (ratio !== null) {
        this.#change(setRatio(this.#edits, this.#source, this.#getRatio(ratio)));
      }
    },

    onSidesSwap: () => {
      this.#change(swapSides(this.#edits, this.#source));
    },

    onTurnLeft: () => {
      this.#change(turn(this.#edits, -1));
    },

    onTurnRight: () => {
      this.#change(turn(this.#edits, 1));
    },

    onMirror: () => {
      this.#change(mirror(this.#edits));
    },

    onReset: () => {
      this.#change({
        ...NO_EDITS,
        quality: this.#edits.quality,
      });
    },

    onSetting: (/** @type {string} */ id, /** @type {number} */ value) => {
      this.#change({
        ...this.#edits,
        [id]: value,
      }, id);
    },
  };

  constructor() {
    super();
    this.setAttribute('ui-ctx', 'images');
  }

  /** @returns {FullEdits | null} */
  get #edits() {
    return this.$['^imageEdits'];
  }

  get #source() {
    /** @type {HTMLImageElement | null} */
    let picture = this.$['^editPicture'];
    return {
      width: picture?.naturalWidth || 0,
      height: picture?.naturalHeight || 0,
    };
  }

  /**
   * @param {FullEdits} edits
   * @param {string} [field]
   */
  #change(edits, field) {
    this.$['^onEditsChange'](edits, field);
  }

  /** @param {string} name - value of a button */
  #getRatio(name) {
    let { width, height } = getTurnedSize(this.#edits, this.#source);
    let ratio = name === ORIGINAL ? `${width}:${height}` : name;
    let frame = getFrame(this.#edits, this.#source);
    // A tall frame stays tall
    return ratio && getRatioKey(ratio).split(':')[frame.width < frame.height ? 'reverse' : 'slice']().join(':');
  }

  #showRatios() {
    let { ratio: chosen } = this.#edits;
    this.querySelectorAll('[ratio]').forEach((button) => {
      let name = button.getAttribute('ratio');
      let ratio = this.#getRatio(name);
      button.toggleAttribute('toggle-on', chosen ? Boolean(ratio) && getRatioKey(ratio) === getRatioKey(chosen) : !ratio);
      if (name && name !== ORIGINAL) {
        button.textContent = ratio;
      }
    });
  }

  #update = () => {
    let edits = this.#edits;
    if (!edits) {
      return;
    }
    let { quality, ...changes } = getChangedEdits(edits);
    let isLoaded = Boolean(this.$['^editPicture']);
    let type = getMimeType(this.$['^openedId']);
    this.$.isLocked = !isLoaded || this.$['^isSavingEdits'];
    this.$.canReset = Object.keys(changes).length > 0;
    this.#showRatios();
    this.$.angleSettings = [
      {
        id: 'angle',
        name: 'Straighten',
        control: 'range',
        min: -MAX_ANGLE,
        max: MAX_ANGLE,
        step: .1,
        unit: '°',
        value: edits.angle,
        defaultValue: 0,
        isWide: true,
      },
    ];
    this.$.sizeFacts = [
      {
        name: 'Original',
        text: formatSize(this.#source),
        value: '',
      },
      {
        name: 'Result',
        text: isLoaded ? formatSize(getResultArea(edits, this.#source)) : '',
        value: '',
      },
    ];
    this.$.hasQuality = hasQuality(type) && canSaveType(type);
    this.$.fileSettings = [
      {
        id: 'quality',
        name: 'Quality',
        control: 'range',
        min: 1,
        max: 100,
        step: 1,
        value: edits.quality,
        defaultValue: NO_EDITS.quality,
      },
    ];
    this.$.fileNote = canSaveType(type)
      ? ''
      : `This browser can not save ${type.split('/')[1].toUpperCase()} files. The result can be saved only as a new image.`;
  };

  renderCallback() {
    initBlocks(this);
    ['^imageEdits', '^editPicture', '^isSavingEdits'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
  }
}

EditPanel.rootStyles = styles;
EditPanel.template = template;

EditPanel.reg('cit-edit-panel');
