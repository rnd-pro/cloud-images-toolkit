import Symbiote from '@symbiotejs/symbiote';
import { formatSize } from '../../getFacts.js';
import { MAX_ANGLE, NO_CROP, NO_EDITS, getChangedEdits, getFrame, getRatioKey, getResultArea, getTurnedSize, hasLight, mirror, setLight, setRatio, swapSides, turn } from '../../imageEdits.js';
import { initBlocks } from '../../initBlocks.js';
import { getAutoLight } from '../../lightCurve.js';
import { LightHistogram } from '../../LightHistogram.js';
import { canSaveType, getMimeType, hasQuality } from '../../renderEdits.js';
import '../cit-facts/cit-facts.js';
import '../cit-histogram/cit-histogram.js';
import '../cit-mark-settings/cit-mark-settings.js';
import '../cit-setting-list/cit-setting-list.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** @typedef {import('../../imageEdits.js').FullEdits} FullEdits */

/** The value of the button for the proportions of the picture */
const ORIGINAL = 'original';

/**
 * Sliders by the state of their list: the name in the edits, the text, and the smallest value
 * @type {Record<string, [string, string, number][]>}
 */
const LIGHT_LISTS = {
  toneSettings: [
    ['brightness', 'Brightness', -100],
    ['contrast', 'Contrast', -100],
    ['highlights', 'Highlights', -100],
    ['shadows', 'Shadows', -100],
  ],
  colorSettings: [
    ['warmth', 'Warmth', -100],
    ['saturation', 'Saturation', -100],
  ],
  detailSettings: [
    ['sharpness', 'Sharpness', 0],
    ['blur', 'Blur', 0],
  ],
};

/** Settings of the chosen tool, instead of the details of the opened image */
export class EditPanel extends Symbiote {

  /** @type {LightHistogram | null} */
  #histogram = null;

  init$ = {
    isLocked: true,
    isCropping: false,
    isLighting: false,
    isMarking: false,
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    angleSettings: [],
    /** @type {import('../../getFacts.js').Fact[]} */
    sizeFacts: [],
    canResetCrop: false,

    /** @type {number[]} */
    levels: [],
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    toneSettings: [],
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    colorSettings: [],
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    detailSettings: [],
    canResetLight: false,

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

    onCropReset: () => {
      this.#change({
        ...this.#edits,
        ...NO_CROP,
      });
    },

    onLightSetting: (/** @type {string} */ id, /** @type {number} */ value) => {
      this.#change(setLight(this.#edits, {
        [id]: value,
      }), id);
    },

    onAuto: () => {
      let levels = this.#histogram.count(this.$['^editPicture'], this.#edits, {});
      this.#change(setLight(this.#edits, getAutoLight(levels)));
    },

    onLightReset: () => {
      this.#change({
        ...this.#edits,
        light: NO_EDITS.light,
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

  #updateLight() {
    let edits = this.#edits;
    /** @type {HTMLImageElement | null} */
    let picture = this.$['^editPicture'];
    if (picture && this.$.isLighting) {
      this.#histogram ??= new LightHistogram();
      this.$.levels = this.#histogram.count(picture, edits);
    }
    this.$.canResetLight = hasLight(edits);
    Object.entries(LIGHT_LISTS).forEach(([list, settings]) => {
      this.$[list] = settings.map(([id, name, min]) => ({
        id,
        name,
        control: 'range',
        min,
        max: 100,
        step: 1,
        value: edits.light[id] || 0,
        defaultValue: 0,
      }));
    });
  }

  #update = () => {
    let edits = this.#edits;
    if (!edits) {
      this.#histogram?.destroy();
      this.#histogram = null;
      this.$.levels = [];
      return;
    }
    let changes = getChangedEdits(edits);
    let isLoaded = Boolean(this.$['^editPicture']);
    let type = getMimeType(this.$['^openedId']);
    this.$.isLocked = !isLoaded || this.$['^isSavingEdits'];
    this.$.isCropping = this.$['^editTool'] === 'crop';
    this.$.isLighting = this.$['^editTool'] === 'light';
    this.$.isMarking = this.$['^editTool'] === 'mark';
    this.$.canResetCrop = Object.keys(NO_CROP).some((name) => name in changes);
    this.#updateLight();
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
    ['^imageEdits', '^editPicture', '^editTool', '^isSavingEdits'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
  }
}

EditPanel.rootStyles = styles;
EditPanel.template = template;

EditPanel.reg('cit-edit-panel');
