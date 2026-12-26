import Symbiote from '@symbiotejs/symbiote';
import { DATA_EDITOR_CSS } from './css.js';
import { DATA_EDITOR_TPL, DATA_FIELD_TPL } from './tpl.js';

/** Values of new fields */
const NEW_VALUES = {
  String: () => '',
  Number: () => 0,
  Boolean: () => false,
  Object: () => ({}),
  Array: () => [],
};

const INPUT_TYPES = {
  number: 'number',
  boolean: 'checkbox',
};

/** One field of an object or one item of an array */
class CitDataField extends Symbiote {

  init$ = {
    key: '',
    value: null,
    onRemove: () => {
      if (window.confirm(`🟡 Remove "${this.$.key}"?`)) {
        this.#editor.removeField(this.$.key);
      }
    },
  }

  /** @returns {CitDataEditor} */
  get #editor() {
    return this.closest('cit-data-editor');
  }

  renderCallback() {
    this.sub('value', (value) => {
      if (value && typeof value === 'object') {
        /** @type {CitDataEditor} */
        let nestedEditor = new CitDataEditor();
        this.ref.value.replaceChildren(nestedEditor);
        nestedEditor.edit(value);
      } else {
        this.ref.value.replaceChildren(this.#createInput(value));
      }
    });
  }

  /**
   * @param {string | number | boolean | null} value
   * @returns {HTMLInputElement}
   */
  #createInput(value) {
    let input = document.createElement('input');
    input.type = INPUT_TYPES[typeof value] || 'text';
    input.setAttribute('aria-label', this.$.key);
    if (typeof value === 'boolean') {
      input.checked = value;
    } else {
      input.value = String(value ?? '');
    }
    if (typeof value === 'number') {
      input.step = 'any';
    }
    input.addEventListener('input', () => {
      if (typeof value === 'boolean') {
        this.#editor.value[this.$.key] = input.checked;
      } else if (typeof value !== 'number') {
        this.#editor.value[this.$.key] = input.value;
      } else if (!Number.isNaN(input.valueAsNumber)) {
        this.#editor.value[this.$.key] = input.valueAsNumber;
      }
    });
    return input;
  }

}

CitDataField.template = DATA_FIELD_TPL;
CitDataField.reg('cit-data-field');

/**
 * Edits a copy of the given data. Fires `input` and `change`, the result is in `value`.
 * Objects and arrays inside the data have nested editors, which change the same copy.
 */
export class CitDataEditor extends Symbiote {

  /** @type {any} */
  #value = {};

  init$ = {
    data: null,
    fields: [],
    isArray: false,
    onAdd: () => {
      let newValue = NEW_VALUES[this.ref.type.value]();
      if (this.$.isArray) {
        this.#value.push(newValue);
      } else {
        let name = this.ref.name.value.trim();
        if (!name || Object.hasOwn(this.#value, name)) {
          this.ref.name.focus();
          return;
        }
        this.#value[name] = newValue;
        this.ref.name.value = '';
      }
      this.#onStructureChange();
    },
    /** Controls for a new field do not change the data */
    onNewFieldInput: (/** @type {Event} */ e) => {
      e.stopPropagation();
    },
  }

  get value() {
    return this.#value;
  }

  /** @param {any} value - is changed by the editor */
  edit(value) {
    this.#value = value;
    this.$.isArray = Array.isArray(value);
    this.#showFields();
  }

  /** @param {string} key */
  removeField(key) {
    if (this.$.isArray) {
      this.#value.splice(Number(key), 1);
    } else {
      delete this.#value[key];
    }
    this.#onStructureChange();
  }

  #showFields() {
    this.$.fields = Object.keys(this.#value).map((key) => ({
      key,
      value: this.#value[key],
    }));
  }

  #onStructureChange() {
    this.#showFields();
    this.dispatchEvent(new Event('change', {
      bubbles: true,
    }));
  }

  renderCallback() {
    this.sub('data', (data) => {
      // The owner can send back the edited data, a new render would take the focus from the input
      if (data && JSON.stringify(data) !== JSON.stringify(this.#value)) {
        this.edit(structuredClone(data));
      }
    });
  }

}

CitDataEditor.rootStyles = DATA_EDITOR_CSS;
CitDataEditor.template = DATA_EDITOR_TPL;
CitDataEditor.reg('cit-data-editor');

export default CitDataEditor;
