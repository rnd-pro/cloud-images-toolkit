import Symbiote, { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import '../cit-setting-control/cit-setting-control.js';
import { styles } from './css.js';

/**
 * @typedef {import('../cit-setting-control/cit-setting-control.js').ControlSetting & {
 *   name: string,
 *   unit?: string,
 *   isWide?: boolean,
 *   defaultValue?: number | string,
 * }} ListSetting - a wide one has the control under its name, a double click on a slider returns the default value
 */

/** @param {ListSetting} setting */
function getValueText({ control, min, unit = '', value }) {
  if (control === 'color') {
    return value || 'Default';
  }
  if (control !== 'range') {
    return '';
  }
  if (min < 0) {
    return `${value > 0 ? '+' : ''}${value}${unit}`;
  }
  return unit === 'ms' && value >= 1000 ? `${value / 1000} s` : `${value}${unit.length > 1 ? ' ' : ''}${unit}`;
}

/** A setting with the control that fits its value */
class SettingRow extends Symbiote {

  init$ = {
    /** @type {ListSetting | null} */
    setting: null,
    name: '',
    control: '',
    text: '',
    isWide: false,
    canReset: false,

    onLabelClick: (e) => {
      // Otherwise a click on the name presses the first color
      if (this.$.control === 'swatches' && !e.target.closest('cit-swatches')) {
        e.preventDefault();
      }
    },

    onDoubleClick: () => {
      let { id, control, defaultValue } = this.$.setting;
      if (control === 'range' && defaultValue !== undefined) {
        this.$['^onSettingChange'](id, defaultValue);
      }
    },

    onReset: (e) => {
      e.preventDefault();
      let { id, defaultValue = '' } = this.$.setting;
      this.$['^onSettingChange'](id, defaultValue);
    },
  };

  renderCallback() {
    this.sub('setting', (/** @type {ListSetting | null} */ setting) => {
      if (!setting) {
        return;
      }
      this.$.name = setting.name;
      this.$.control = setting.control;
      this.$.text = getValueText(setting);
      this.$.isWide = Boolean(setting.isWide);
      this.$.canReset = setting.control === 'color' && Boolean(setting.value) && setting.value !== setting.defaultValue;
    });
  }
}

SettingRow.template = html`
<label ${{'@control': 'control', '@wide': 'isWide', onclick: 'onLabelClick', ondblclick: 'onDoubleClick'}}>
  <span>{{name}}</span>
  <cit-setting-control ${{'$.setting': 'setting'}}></cit-setting-control>
  <output>{{text}}</output>
  <button round title="Use the default" ${{'@hidden': '!canReset', onclick: 'onReset'}}>${icon('close')}</button>
</label>
`;

SettingRow.reg('cit-setting-row');

/** Settings with clear names for a panel at the right */
export class SettingList extends Symbiote {

  init$ = {
    /** @type {ListSetting[]} */
    settings: [],
    rows: [],
    /** @type {(id: string, value: any) => void} */
    onChange: null,

    onSettingChange: (/** @type {string} */ id, /** @type {any} */ value) => {
      if (!Number.isNaN(value)) {
        this.$.onChange(id, value);
      }
    },
  };

  renderCallback() {
    this.sub('settings', (/** @type {ListSetting[]} */ settings) => {
      this.$.rows = settings.map((setting) => ({
        setting,
      }));
    });
  }
}

SettingList.rootStyles = styles;

SettingList.template = html`
<div itemize="rows" item-tag="cit-setting-row"></div>
`;

SettingList.reg('cit-setting-list');
