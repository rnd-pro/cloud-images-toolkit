import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

/** A list of short texts. It has a value and the "input" event, like a field */
export class CitChips extends Symbiote {

  init$ = {
    /** @type {{ text: string }[]} */
    chips: [],

    onRemove: (e) => {
      // The label of the field must not get this click
      e.preventDefault();
      let index = [...this.querySelectorAll('cit-chip')].indexOf(e.target.closest('cit-chip'));
      this.#change(this.value.toSpliced(index, 1));
      this.ref.input.focus();
    },

    onKey: (/** @type {KeyboardEvent} */ e) => {
      let { value } = this.ref.input;
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        this.$.onAdd();
      } else if (e.key === 'Backspace' && !value) {
        this.#change(this.value.slice(0, -1));
      }
    },

    // Also when the field loses the focus, for example by a click on Save
    onAdd: () => {
      let texts = this.ref.input.value.split(/[\s,]+/).filter(Boolean);
      this.ref.input.value = '';
      if (texts.length) {
        this.#change([...new Set([...this.value, ...texts])]);
      }
    },
  };

  /** @returns {string[]} */
  get value() {
    return this.$.chips.map(({ text }) => text);
  }

  set value(texts) {
    this.$.chips = texts.map((text) => ({
      text: String(text),
    }));
  }

  /** @param {string[]} texts */
  #change(texts) {
    this.value = texts;
    this.dispatchEvent(new Event('input', {
      bubbles: true,
    }));
  }

  renderCallback() {
    // The text that is not added yet is not a change
    this.ref.input.addEventListener('input', (e) => e.stopPropagation());
  }
}

CitChips.rootStyles = css`
cit-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0 4px;
  min-height: var(--ui-size);
  padding: 0 4px;
  background-color: var(--color-1);
  border-radius: var(--radius-min) var(--radius-min) 0 0;
  border-bottom: 1px solid rgba(255, 255, 255, .4);
  cursor: text;

  &:focus-within {
    border-bottom-color: currentColor;
  }

  > div {
    display: contents;
  }

  cit-chip {
    display: flex;
    align-items: center;
    position: relative;
    isolation: isolate;
    height: calc(var(--ui-size) - 1px);
    padding-left: 8px;
    font-size: var(--text-min);

    &::before {
      content: '';
      position: absolute;
      inset: 4px 0;
      z-index: -1;
      border-radius: var(--radius-min);
      background-color: var(--bg-active);
    }

    button[round] {
      height: 100%;
      background: none;
      color: var(--color-quiet);

      &:hover {
        color: var(--color-2);
      }

      span {
        font-size: 14px;
      }
    }
  }

  input {
    /* The first one in the code, so the label belongs to it */
    order: 1;
    flex: 1;
    width: 0;
    min-width: 60px;
    height: calc(var(--ui-size) - 1px);
    padding: 0 8px;

    &,
    &:focus {
      border: none;
    }
  }
}
`;

CitChips.template = html`
<input ref="input" placeholder="Add" ${{onkeydown: 'onKey', onchange: 'onAdd'}}>
<div itemize="chips" item-tag="cit-chip">
  <template>
    {{text}}<button round type="button" title="Remove" ${{onclick: '^onRemove'}}>${icon('close')}</button>
  </template>
</div>
`;

CitChips.reg('cit-chips');
