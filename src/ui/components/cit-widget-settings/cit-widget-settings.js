import Symbiote, { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import { getWidgetSettings, withSetting } from '../../widgetSettings.js';
import '../cit-setting-control/cit-setting-control.js';
import { styles } from './css.js';

/** @param {import('../../widgetSettings.js').WidgetSetting} setting */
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

  init$ = {
    /** @type {import('../../widgetSettings.js').WidgetSetting | null} */
    setting: null,
    name: '',
    control: '',
    text: '',
    canReset: false,

    onReset: (e) => {
      e.preventDefault();
      this.$['^onSettingChange'](this.$.setting.id, '');
    },
  };

  renderCallback() {
    this.sub('setting', (/** @type {import('../../widgetSettings.js').WidgetSetting | null} */ setting) => {
      if (!setting) {
        return;
      }
      this.$.name = setting.name;
      this.$.control = setting.control;
      this.$.text = getValueText(setting);
      this.$.canReset = setting.control === 'color' && Boolean(setting.value);
    });
  }
}

WidgetSettingRow.template = html`
<label ${{'@control': 'control'}}>
  <span>{{name}}</span>
  <cit-setting-control ${{'$.setting': 'setting'}}></cit-setting-control>
  <output>{{text}}</output>
  <button round title="Use the default" ${{'@hidden': '!canReset', onclick: 'onReset'}}>${icon('close')}</button>
</label>
`;

WidgetSettingRow.reg('cit-widget-setting');

/** Settings of the opened widget with clear names, the rest is in JSON */
export class WidgetSettings extends Symbiote {

  init$ = {
    settings: [],

    onSettingChange: (/** @type {string} */ id, /** @type {any} */ value) => {
      if (!Number.isNaN(value)) {
        this.$['^onWidgetChange'](withSetting(this.$['^widget'], id, value), id);
      }
    },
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
