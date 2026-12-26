import Symbiote, { html } from '@symbiotejs/symbiote';
import { getWidgetSettings, withSetting } from '../../widgetSettings.js';
import '../cit-setting-list/cit-setting-list.js';

/** Settings of the opened widget with clear names, the rest is in JSON */
export class WidgetSettings extends Symbiote {

  init$ = {
    settings: [],

    onChange: (/** @type {string} */ id, /** @type {any} */ value) => {
      this.$['^onWidgetChange'](withSetting(this.$['^widget'], id, value), id);
    },
  };

  renderCallback() {
    this.sub('^widget', (/** @type {WidgetData} */ widget) => {
      this.$.settings = widget ? getWidgetSettings(widget) : [];
    });
  }
}

WidgetSettings.template = html`
<cit-setting-list ${{'$.settings': 'settings', '$.onChange': 'onChange'}}></cit-setting-list>
`;

WidgetSettings.reg('cit-widget-settings');
