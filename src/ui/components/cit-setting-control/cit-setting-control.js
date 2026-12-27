import Symbiote, { css } from '@symbiotejs/symbiote';
import '../cit-chips/cit-chips.js';
import '../cit-swatches/cit-swatches.js';

/**
 * @typedef {Object} ControlSetting
 * @property {string} id
 * @property {'range' | 'number' | 'switch' | 'select' | 'text' | 'lines' | 'color' | 'swatches' | 'chips'} control
 * @property {any} [value]
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [step]
 * @property {Record<string, string>} [options] - names by values
 * @property {string} [placeholder]
 */

/**
 * @typedef {Object} Control
 * @property {(setting: ControlSetting) => HTMLElement} create
 * @property {(el: any) => any} read
 * @property {(el: any, value: any) => void} write
 */

/**
 * @param {string} type
 * @param {Partial<HTMLInputElement>} [props]
 */
function createInput(type, props) {
  return Object.assign(document.createElement('input'), {
    type,
    ...props,
  });
}

let readValue = (/** @type {HTMLInputElement} */ el) => el.value.trim();

let writeValue = (/** @type {HTMLInputElement} */ el, /** @type {any} */ value) => {
  el.value = value ?? '';
};

/** @type {Record<ControlSetting['control'], Control>} */
const CONTROLS = {
  range: {
    create: ({ min, max, step }) => createInput('range', {
      min: String(min),
      max: String(max),
      step: String(step),
    }),
    read: (el) => el.valueAsNumber,
    write: writeValue,
  },
  number: {
    create: ({ placeholder = '' }) => createInput('number', {
      step: 'any',
      placeholder,
    }),
    read: (el) => el.valueAsNumber,
    write: writeValue,
  },
  switch: {
    create: () => {
      let input = createInput('checkbox');
      input.toggleAttribute('switch', true);
      return input;
    },
    read: (el) => el.checked,
    write: (el, value) => {
      el.checked = value;
    },
  },
  select: {
    create: ({ options }) => {
      let select = document.createElement('select');
      select.append(...Object.entries(options).map(([value, name]) => new Option(name, value)));
      return select;
    },
    read: readValue,
    write: writeValue,
  },
  text: {
    create: ({ placeholder = '' }) => createInput('text', {
      placeholder,
      spellcheck: false,
    }),
    read: readValue,
    write: writeValue,
  },
  lines: {
    create: () => document.createElement('textarea'),
    read: (el) => el.value.split('\n').map((line) => line.trim()).filter(Boolean),
    write: (el, value) => {
      el.value = (value || []).join('\n');
    },
  },
  color: {
    create: () => createInput('color'),
    read: readValue,
    write: (el, value) => {
      el.value = value || '#000000';
    },
  },
  swatches: {
    create: () => document.createElement('cit-swatches'),
    read: (el) => el.value,
    write: writeValue,
  },
  chips: {
    create: () => document.createElement('cit-chips'),
    read: (el) => el.value,
    write: (el, value) => {
      el.value = [value ?? []].flat();
    },
  },
};

/** An empty number is `NaN` in the field, and there is no value in the data */
let getText = (/** @type {any} */ value) => JSON.stringify(value ?? null);

/** The control that fits the value of a setting. The changes go to `onSettingChange` of an ancestor */
export class SettingControl extends Symbiote {

  /** @type {HTMLElement} */
  #control;

  #kind = '';

  init$ = {
    /** @type {ControlSetting | null} */
    setting: null,
  };

  #create() {
    let { control } = this.$.setting;
    let { create, read } = CONTROLS[control];
    this.#control = create(this.$.setting);
    this.#control.addEventListener('input', () => {
      this.$['^onSettingChange'](this.$.setting.id, read(this.#control));
    });
    this.replaceChildren(this.#control);
  }

  renderCallback() {
    this.sub('setting', (/** @type {ControlSetting | null} */ setting) => {
      if (!setting) {
        return;
      }
      let { id, control, min, max, options, placeholder, value } = setting;
      let kind = JSON.stringify([id, control, min, max, options, placeholder]);
      if (kind !== this.#kind) {
        this.#kind = kind;
        this.#create();
      }
      let { read, write } = CONTROLS[control];
      // The text that is being typed stays as it is
      if (getText(read(this.#control)) !== getText(value)) {
        write(this.#control, value);
      }
    });
  }
}

SettingControl.rootStyles = css`
cit-setting-control {
  display: grid;
  min-width: 0;

  &[hidden] {
    display: none;
  }
}
`;

SettingControl.reg('cit-setting-control');
