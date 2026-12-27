import Symbiote, { html } from '@symbiotejs/symbiote';
import { configs } from '../../../node/CFG.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getFirstOpacity, getSizeLimits, isTextMark, resetMark, setMarkSides, setRepeated } from '../../imageMark.js';
import '../cit-setting-list/cit-setting-list.js';
import { styles } from './css.js';

/** @typedef {import('../cit-setting-list/cit-setting-list.js').ListSetting} ListSetting */

/**
 * Rows from the top, each from the left
 * @type {[string, string][]}
 */
const PLACES = [
  ['-1 -1', 'Top left'],
  ['0 -1', 'Top'],
  ['1 -1', 'Top right'],
  ['-1 0', 'Left'],
  ['0 0', 'Middle'],
  ['1 0', 'Right'],
  ['-1 1', 'Bottom left'],
  ['0 1', 'Bottom'],
  ['1 1', 'Bottom right'],
];

const FONTS = {
  sans: 'Sans',
  serif: 'Serif',
  mono: 'Mono',
};

/**
 * @param {ImageMark} mark
 * @returns {ListSetting[]}
 */
function getSettings(mark) {
  let { size, opacity, color, font, isRepeated = false, gap, angle } = mark;
  let first = resetMark(mark);
  let firstRepeated = setRepeated(mark, true);
  return [
    {
      id: 'size',
      name: 'Size',
      control: 'range',
      ...getSizeLimits(mark),
      step: .1,
      unit: '%',
      value: size,
      defaultValue: first.size,
    },
    {
      id: 'opacity',
      name: 'Opacity',
      control: 'range',
      min: 5,
      max: 100,
      step: 1,
      unit: '%',
      value: opacity,
      defaultValue: getFirstOpacity(isRepeated),
    },
    ...(isTextMark(mark) ? /** @type {ListSetting[]} */ ([
      {
        id: 'color',
        name: 'Color',
        control: 'color',
        value: color,
        defaultValue: first.color,
      },
      {
        id: 'font',
        name: 'Font',
        control: 'select',
        options: FONTS,
        value: font,
      },
    ]) : []),
    {
      id: 'isRepeated',
      name: 'Repeat over the picture',
      control: 'switch',
      value: isRepeated,
    },
    ...(isRepeated ? /** @type {ListSetting[]} */ ([
      {
        id: 'gap',
        name: 'Gap',
        control: 'range',
        min: 0,
        max: 50,
        step: 1,
        unit: '%',
        value: gap,
        defaultValue: firstRepeated.gap,
      },
      {
        id: 'angle',
        name: 'Angle',
        control: 'range',
        min: -90,
        max: 90,
        step: 1,
        unit: '°',
        value: angle,
        defaultValue: firstRepeated.angle,
      },
    ]) : []),
  ];
}

/** Settings of the watermark tool */
export class MarkSettings extends Symbiote {

  init$ = {
    hasMark: false,
    isText: false,
    isPicture: false,
    hasPlace: false,
    canReset: false,
    src: '',
    pictureName: '',
    /** @type {import('../cit-setting-control/cit-setting-control.js').ControlSetting | null} */
    textSetting: null,
    /** @type {ListSetting[]} */
    settings: [],

    onKindClick: (e) => {
      let kind = e.target.getAttribute('kind');
      if (kind !== null) {
        this.$['^onMarkKind'](kind);
      }
    },

    onPlaceClick: (e) => {
      let place = e.target.getAttribute('place');
      if (place) {
        let [x, y] = place.split(' ').map(Number);
        this.#change(setMarkSides(this.#mark, x, y));
      }
    },

    onSettingChange: (/** @type {string} */ id, /** @type {any} */ value) => {
      this.#change(id === 'isRepeated' ? setRepeated(this.#mark, value) : {
        ...this.#mark,
        [id]: value,
      }, id);
    },

    onReset: () => {
      this.#change(resetMark(this.#mark));
    },
  };

  /** @returns {ImageMark | null} */
  get #mark() {
    return this.$['^imageEdits']?.mark || null;
  }

  /**
   * @param {ImageMark} mark
   * @param {string} [field]
   */
  #change(mark, field) {
    this.$['^onEditsChange']({
      ...this.$['^imageEdits'],
      mark,
    }, field);
  }

  /**
   * @param {string} name - of an attribute of the buttons
   * @param {string} value
   */
  #showChosen(name, value) {
    this.querySelectorAll(`[${name}]`).forEach((el) => {
      el.toggleAttribute('toggle-on', el.getAttribute(name) === value);
    });
  }

  #update = () => {
    let mark = this.#mark;
    let isText = Boolean(mark) && isTextMark(mark);
    this.$.hasMark = Boolean(mark);
    this.$.isText = isText;
    this.$.isPicture = Boolean(mark) && !isText;
    this.$.hasPlace = Boolean(mark) && !mark.isRepeated;
    this.$.canReset = Boolean(mark) && JSON.stringify(mark) !== JSON.stringify(resetMark(mark));
    this.#showChosen('kind', !mark ? '' : isText ? 'text' : 'picture');
    this.#showChosen('place', mark ? `${mark.sideX} ${mark.sideY}` : '');
    this.$.settings = mark ? getSettings(mark) : [];
    if (isText) {
      this.$.textSetting = {
        id: 'text',
        control: 'text',
        placeholder: 'Text',
        value: mark.text,
      };
    }
  };

  #updatePicture = () => {
    this.$.src = this.$['^markPicture']?.src || '';
    this.$.pictureName = this.$['^markPath'].replace(getSrcFolder(configs[this.$['APP/collectionIndex']]), '') || 'Not found';
  };

  renderCallback() {
    this.sub('^imageEdits', this.#update);
    ['^markPicture', '^markPath'].forEach((name) => {
      this.sub(name, this.#updatePicture);
    });
  }
}

MarkSettings.rootStyles = styles;

MarkSettings.template = html`
<div kinds ${{onclick: 'onKindClick'}}>
  <button kind="">None</button>
  <button kind="text">Text</button>
  <button kind="picture">Image</button>
</div>
<cit-setting-control ${{'@hidden': '!isText', '$.setting': 'textSetting'}}></cit-setting-control>
<div picture ${{'@hidden': '!isPicture'}}>
  <img alt="" ${{'@hidden': '!src', src: 'src'}}>
  <span ${{'@title': '^markPath'}}>{{pictureName}}</span>
  <button ${{onclick: '^onMarkPictureChoose'}}>Change</button>
</div>
<div place-row ${{'@hidden': '!hasPlace'}}>
  Place
  <div places ${{onclick: 'onPlaceClick'}}>${PLACES.map(([place, title]) => `<button place="${place}" title="${title}"></button>`).join('')}</div>
</div>
<cit-setting-list ${{'@hidden': '!hasMark', '$.settings': 'settings', '$.onChange': 'onSettingChange'}}></cit-setting-list>
<div controls ${{'@hidden': '!hasMark'}}>
  <button reset ${{'@disabled': '!canReset', onclick: 'onReset'}}>Reset</button>
</div>
`;

MarkSettings.reg('cit-mark-settings');
