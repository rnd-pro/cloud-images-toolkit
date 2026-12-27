import Symbiote from '@symbiotejs/symbiote';
import { configs, profiles } from '../../../node/CFG.js';
import { SETTING_GROUPS, getConfigValue, hasOnlyFieldErrors, withConfigValue } from '../../settingFields.js';
import { WsClient } from '../../WsClient.js';
import '../cit-json/cit-json.js';
import './cit-config-setting.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const RESTART_NOTE = 'CIT restarts after saving, the dashboard opens again by itself';

/** A group is the current one when its title is near the top */
const TITLE_OFFSET = 60;

/**
 * The collection that is shown now
 * @typedef {Object} ShownSettings
 * @property {CITConfig} profile
 * @property {CITConfig} savedProfile
 * @property {Record<string, string>} fieldErrors - reasons by the names of the fields
 */

/** Settings of all collections, they are saved together */
export class CitSettings extends Symbiote {

  #index = 0;

  #group = 0;

  /** Changed settings of the collections */
  #profiles = [...profiles];

  /** @type {ProfileError[]} */
  #errors = [];

  #isSaving = false;

  init$ = {
    /** @type {{ name: string, index: number, isCurrent: boolean, isChanged: boolean, isWrong: boolean }[]} */
    collections: [],
    /** @type {{ name: string, index: number, isCurrent: boolean, isWrong: boolean }[]} */
    groups: [],
    /** @type {ShownSettings} */
    shown: {
      profile: profiles[0],
      savedProfile: profiles[0],
      fieldErrors: {},
    },
    name: '',
    profile: profiles[0],
    jsonError: '',
    note: RESTART_NOTE,
    isNoteWrong: false,
    canUndo: false,
    canSave: false,

    onCollectionClick: (e) => {
      this.#index = e.target.closest('cit-settings-collection').$.index;
      this.$.jsonError = '';
      this.ref.form.scrollTop = 0;
      this.#update();
    },

    onGroupClick: (e) => {
      let { index } = e.target.closest('cit-settings-group').$;
      this.#scrollTo(this.ref.form.querySelectorAll('section')[index], index);
    },

    onScroll: () => {
      let { form } = this.ref;
      let sections = [...form.querySelectorAll('section')];
      this.#showGroup(sections.findLastIndex((section) => section.offsetTop - TITLE_OFFSET <= form.scrollTop));
    },

    onSettingChange: (/** @type {string} */ id, /** @type {any} */ value) => {
      this.$.jsonError = '';
      this.#change(withConfigValue(this.#profiles[this.#index], profiles[this.#index], id, value));
    },

    onJsonChange: (/** @type {CITConfig} */ profile) => {
      this.$.jsonError = '';
      this.#change(profile);
    },

    onJsonError: (/** @type {string} */ text) => {
      this.$.jsonError = text;
      this.#update();
    },

    onUndo: () => {
      this.$.jsonError = '';
      this.#profiles[this.#index] = profiles[this.#index];
      this.#errors = this.#errors.filter(({ collectionIndex }) => collectionIndex !== this.#index);
      this.#update();
    },

    onSave: () => this.#save(),

    onKey: (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.$.onClose();
      } else if (e.key === 's' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        // The last typed value has to be read first
        /** @type {HTMLElement} */ (document.activeElement).blur();
        this.#save();
      }
    },

    onClose: async () => {
      let isChanged = this.#changedIndexes.length > 0 || Boolean(this.$.jsonError);
      if (this.#isSaving || isChanged && !await this.$['^ask']({
        title: 'Close the settings?',
        text: 'The changes are not saved, and they will be lost.',
        actionText: 'Close without saving',
        isDangerous: true,
      })) {
        return;
      }
      this.ref.dialog.close();
    },
  };

  get #changedIndexes() {
    return profiles.map((_, index) => index).filter((index) => {
      return JSON.stringify(this.#profiles[index]) !== JSON.stringify(profiles[index]);
    });
  }

  /** @param {CITConfig} profile */
  #change(profile) {
    let old = this.#profiles[this.#index];
    this.#profiles[this.#index] = profile;
    // The reason can be gone for the changed fields, the next save checks them again
    this.#errors = this.#errors.map((error) => error.collectionIndex === this.#index ? {
      ...error,
      fields: Object.fromEntries(Object.entries(error.fields).filter(([field]) => {
        return JSON.stringify(getConfigValue(profile, field)) === JSON.stringify(getConfigValue(old, field));
      })),
    } : error).filter(({ fields }) => Object.keys(fields).length);
    this.#update();
  }

  /**
   * @param {Element | null} el - there is no field for some errors
   * @param {number} group
   */
  #scrollTo(el, group) {
    el?.scrollIntoView();
    // The last groups do not reach the top, and the event of the scrolling comes before this
    requestAnimationFrame(() => this.#showGroup(group));
  }

  /** @param {number} group */
  #showGroup(group) {
    if (group !== this.#group) {
      this.#group = Math.max(group, 0);
      this.#updateGroups();
    }
  }

  #updateGroups() {
    let { fieldErrors } = this.$.shown;
    this.$.groups = SETTING_GROUPS.map(({ name, fields }, index) => ({
      name,
      index,
      isCurrent: index === this.#group,
      isWrong: fields.some(({ id }) => id in fieldErrors),
    }));
  }

  /** @param {ProfileError} [error] */
  #getErrorText(error) {
    let isMarked = error && this.$['APP/settingsTab'] === 'settings' && hasOnlyFieldErrors(error);
    return isMarked ? 'The settings are not saved, look at the marked fields' : error?.text;
  }

  #update() {
    let index = this.#index;
    let changed = this.#changedIndexes;
    let error = this.#errors.find(({ collectionIndex }) => collectionIndex === index);
    let wrongText = this.$.jsonError ? 'The text in the JSON tab has an error' : this.#getErrorText(error);
    this.$.shown = {
      profile: this.#profiles[index],
      savedProfile: profiles[index],
      fieldErrors: error?.fields || {},
    };
    this.$.profile = this.#profiles[index];
    this.$.name = configs[index].name;
    this.$.collections = configs.map(({ name }, i) => ({
      name: this.#profiles[i].name || name,
      index: i,
      isCurrent: i === index,
      isChanged: changed.includes(i),
      isWrong: this.#errors.some(({ collectionIndex }) => collectionIndex === i),
    }));
    this.#updateGroups();
    this.$.note = this.#isSaving ? 'CIT is restarting...' : wrongText || RESTART_NOTE;
    this.$.isNoteWrong = !this.#isSaving && Boolean(wrongText);
    this.$.canUndo = !this.#isSaving && (changed.includes(index) || Boolean(this.$.jsonError));
    this.$.canSave = !this.#isSaving && changed.length > 0 && !this.$.jsonError;
  }

  #showError() {
    let { collectionIndex } = this.#errors[0];
    this.#index = collectionIndex;
    this.#update();
    this.#scrollTo(this.ref.form.querySelector('cit-config-setting:has([wrong])'), this.$.groups.findIndex(({ isWrong }) => isWrong));
  }

  async #save() {
    if (!this.$.canSave || !await this.$['^canLeave']()) {
      return;
    }
    this.$.canSave = false;
    try {
      this.#errors = await WsClient.request('SAVE_CONFIG', {
        profiles: Object.fromEntries(this.#changedIndexes.map((index) => [index, this.#profiles[index]])),
      });
    } catch (error) {
      this.$['^message'] = `🔴 The settings are not saved. ${error.message}`;
      this.#update();
      return;
    }
    if (this.#errors.length) {
      this.#showError();
      return;
    }
    // The page reloads, and the browser must not ask about the changes again
    this.$['^isWidgetOpen'] = false;
    this.$['^isStoryOpen'] = false;
    this.#isSaving = true;
    this.#update();
  }

  renderCallback() {
    this.sub('APP/settingsTab', () => this.#update());
  }

  /** @param {string} [groupName] - without it the settings are open from the top */
  open(groupName) {
    this.#index = this.$['APP/collectionIndex'];
    this.#group = 0;
    this.#profiles = [...profiles];
    this.#errors = [];
    this.$.jsonError = '';
    this.$['APP/settingsTab'] = 'settings';
    this.#update();
    this.ref.dialog.showModal();
    this.ref.form.scrollTop = 0;
    if (groupName) {
      let group = SETTING_GROUPS.findIndex(({ name }) => name === groupName);
      this.#scrollTo(this.ref.form.querySelectorAll('section')[group], group);
    }
  }
}

CitSettings.rootStyles = styles;
CitSettings.template = template;

CitSettings.reg('cit-settings');
