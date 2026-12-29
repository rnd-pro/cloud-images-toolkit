import Symbiote, { html } from '@symbiotejs/symbiote';
import { getConfigValue, getSetting } from '../../settingFields.js';
import '../cit-setting-control/cit-setting-control.js';

/** A field of the config with a short explanation, or with the reason why its value is wrong */
export class ConfigSetting extends Symbiote {

  init$ = {
    /** @type {import('../cit-setting-control/cit-setting-control.js').ControlSetting | null} */
    setting: null,
    name: '',
    note: '',
    isWrong: false,
    isChanged: false,
  };

  #update = () => {
    let id = this.getAttribute('field');
    let { profile, savedProfile, fieldErrors } = this.$['^shown'];
    let { name, note = '', isHidden, configId, hasOwnErrors, ...setting } = getSetting(id, profile);
    let error = hasOwnErrors ? fieldErrors[configId] : '';
    this.hidden = isHidden;
    this.$.setting = setting;
    this.$.name = name;
    this.$.note = error || note;
    this.$.isWrong = Boolean(error);
    this.$.isChanged = JSON.stringify(getConfigValue(profile, configId)) !== JSON.stringify(getConfigValue(savedProfile, configId));
  };

  renderCallback() {
    this.sub('^shown', this.#update);
  }
}

ConfigSetting.template = html`
<label>
  <span ${{'@changed': 'isChanged', textContent: 'name'}}></span>
  <cit-setting-control ${{'$.setting': 'setting', '@wrong': 'isWrong'}}></cit-setting-control>
</label>
<small ${{'@wrong': 'isWrong', textContent: 'note'}}></small>
`;

ConfigSetting.reg('cit-config-setting');
