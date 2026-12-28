import Symbiote, { html, css } from '@symbiotejs/symbiote';

/** An empty value is the default color */
const COLORS = {
  '': '#0088ff',
  '#ffdd00': '#ffdd00',
  '#ff6640': '#ff6640',
  '#00cc88': '#00cc88',
  '#ffffff': '#ffffff',
};

/** Ready colors and any other one. It has a value and the "input" event, like a field */
export class CitSwatches extends Symbiote {

  init$ = {
    value: '',
    colors: [],
    otherColor: '',
    isOther: false,

    onColorClick: (e) => {
      let swatch = e.target.closest('cit-swatch');
      if (swatch) {
        this.#change(swatch.$.value);
      }
    },

    onOtherInput: (e) => {
      e.stopPropagation();
      this.#change(e.target.value);
    },
  };

  /** @returns {string} */
  get value() {
    return this.$.value;
  }

  set value(value) {
    this.$.value = value || '';
  }

  /** @param {string} value */
  #change(value) {
    this.value = value;
    this.dispatchEvent(new Event('input', {
      bubbles: true,
    }));
  }

  renderCallback() {
    this.sub('value', (/** @type {string} */ value) => {
      this.$.isOther = !Object.hasOwn(COLORS, value);
      this.$.otherColor = this.$.isOther ? value : '#888888';
      this.$.colors = Object.entries(COLORS).map(([id, color]) => ({
        value: id,
        color,
        isCurrent: id === value,
      }));
    });
  }
}

CitSwatches.rootStyles = css`
cit-swatches {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 2px;

  > div {
    display: contents;
  }

  button,
  input {
    width: var(--ui-size);
    min-width: 0;
    height: var(--ui-size);
    padding: 0;
    border: none;
    border-radius: var(--radius-min);
    cursor: pointer;

    &[current] {
      outline: 2px solid var(--color-value);
      outline-offset: 2px;
    }
  }

  input:not([current]) {
    opacity: 0;
  }

  label {
    display: contents;
  }

  [other] {
    display: grid;
    border-radius: var(--radius-min);
    background: conic-gradient(red, yellow, lime, aqua, blue, magenta, red);
  }
}
`;

CitSwatches.template = html`
<div itemize="colors" item-tag="cit-swatch" ${{onclick: 'onColorClick'}}>
  <template><button type="button" ${{'@current': 'isCurrent', '@title': 'color', 'style.backgroundColor': 'color'}}></button></template>
</div>
<div other title="Other color">
  <input type="color" ${{value: 'otherColor', '@current': 'isOther', oninput: 'onOtherInput'}}>
</div>
`;

CitSwatches.reg('cit-swatches');
