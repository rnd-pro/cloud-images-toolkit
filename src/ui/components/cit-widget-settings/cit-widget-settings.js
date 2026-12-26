import Symbiote, { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import { getWidgetSettings, withSetting } from '../../widgetSettings.js';
import { styles } from './css.js';

/** @typedef {import('../../widgetSettings.js').WidgetSetting & { value: any }} SettingWithValue */

/**
 * @typedef {Object} Control
 * @property {(setting: SettingWithValue) => HTMLElement} create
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

/** @param {SettingWithValue} setting */
let getLimits = ({ min, max, step }) => ({
  min: String(min),
  max: String(max),
  step: String(step),
});

let readValue = (/** @type {HTMLInputElement} */ el) => el.value.trim();

let writeValue = (/** @type {HTMLInputElement} */ el, /** @type {any} */ value) => {
  el.value = value;
};

/** @type {Record<import('../../widgetSettings.js').WidgetSetting['control'], Control>} */
const CONTROLS = {
  range: {
    create: (setting) => createInput('range', getLimits(setting)),
    read: (el) => el.valueAsNumber,
    write: writeValue,
  },
  number: {
    create: () => createInput('number', {
      step: 'any',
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
    create: () => createInput('text'),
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
};

/** @param {SettingWithValue} setting */
function getValueText({ control, unit = '', value }) {
  if (control === 'color') {
    return value || 'Default';
  }
  if (control !== 'range') {
    return '';
  }
  return unit === 'ms' && value >= 1000 ? `${value / 1000} s` : `${value}${unit.length > 1 ? ' ' : ''}${unit}`;
}

/** A setting with the control that fits its value */
class WidgetSettingRow extends Symbiote {

  /** @type {HTMLElement} */
  #control;

  #kind = '';

  init$ = {
    /** @type {SettingWithValue} */
    setting: null,
    name: '',
    control: '',
    text: '',
    canReset: false,

    onReset: (e) => {
      e.preventDefault();
      this.#change('');
    },
  };

  /** @param {any} value */
  #change(value) {
    let { id } = this.$.setting;
    this.$['^onWidgetChange'](withSetting(this.$['^widget'], id, value), id);
  }

  #createControl() {
    let { control } = this.$.setting;
    let { create, read } = CONTROLS[control];
    this.#control = create(this.$.setting);
    this.#control.addEventListener('input', () => {
      let value = read(this.#control);
      if (!Number.isNaN(value)) {
        this.#change(value);
      }
    });
    this.ref.control.replaceChildren(this.#control);
  }

  renderCallback() {
    this.sub('setting', (/** @type {SettingWithValue} */ setting) => {
      if (!setting) {
        return;
      }
      let { id, name, control, min, max, options, value } = setting;
      let kind = JSON.stringify([id, control, min, max, options]);
      if (kind !== this.#kind) {
        this.#kind = kind;
        this.#createControl();
      }
      this.$.name = name;
      this.$.control = control;
      this.$.text = getValueText(setting);
      this.$.canReset = control === 'color' && Boolean(value);
      let { read, write } = CONTROLS[control];
      // The text that is being typed stays as it is
      if (JSON.stringify(read(this.#control)) !== JSON.stringify(value)) {
        write(this.#control, value);
      }
    });
  }
}

WidgetSettingRow.template = html`
<label ${{'@control': 'control'}}>
  <span>{{name}}</span>
  <div ref="control"></div>
  <output>{{text}}</output>
  <button round title="Use the default" ${{'@hidden': '!canReset', onclick: 'onReset'}}>${icon('close')}</button>
</label>
`;

WidgetSettingRow.reg('cit-widget-setting');

/** Settings of the opened widget with clear names, the rest is in JSON */
export class WidgetSettings extends Symbiote {

  init$ = {
    settings: [],
  };

  renderCallback() {
    this.sub('^widget', (/** @type {WidgetData} */ widget) => {
      this.$.settings = widget ? getWidgetSettings(widget).map((setting) => ({
        setting,
      })) : [];
    });
  }
}

WidgetSettings.rootStyles = styles;

WidgetSettings.template = html`
<div itemize="settings" item-tag="cit-widget-setting"></div>
`;

WidgetSettings.reg('cit-widget-settings');
