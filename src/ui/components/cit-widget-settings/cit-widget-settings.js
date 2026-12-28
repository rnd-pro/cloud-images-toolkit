import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import { getWidgetSettings, withSetting } from '../../widgetSettings.js';
import '../cit-setting-list/cit-setting-list.js';

/** Settings of the opened widget with clear names, the rest is in JSON */
export class WidgetSettings extends Symbiote {

  init$ = {
    settings: [],
    isMap: false,

    onChange: (/** @type {string} */ id, /** @type {any} */ value) => {
      this.$['^onWidgetChange'](withSetting(this.$['^widget'], id, value), id);
    },
  };

  renderCallback() {
    this.sub('^widget', (/** @type {WidgetData} */ widget) => {
      this.$.settings = widget ? getWidgetSettings(widget) : [];
      this.$.isMap = widget?.imsType === 'map';
    });
  }
}

WidgetSettings.rootStyles = css`
cit-widget-settings {
  display: grid;
  gap: var(--gap-mid);
}
`;

WidgetSettings.template = html`
<div controls grow ${{'@hidden': '!isMap'}}>
  <button title="Pages open the map at this place and zoom" ${{onclick: '^onMapViewUse'}}>${icon('check')}Use the current view</button>
</div>
<cit-setting-list ${{'$.settings': 'settings', '$.onChange': 'onChange'}}></cit-setting-list>
`;

WidgetSettings.reg('cit-widget-settings');
