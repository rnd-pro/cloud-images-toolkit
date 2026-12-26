import Symbiote, { html, css } from '@symbiotejs/symbiote';

const INPUT_DELAY = 400;

/** Data as text. The changes go to `onChange`, a text that is not JSON goes to `onError` */
export class CitJson extends Symbiote {

  /** @type {number} */
  #inputTimeout;

  init$ = {
    /** @type {Object | null} */
    data: null,
    error: '',
    /** @type {(data: any) => void} */
    onChange: null,
    /** @type {(text: string) => void} */
    onError: null,

    onInput: () => {
      window.clearTimeout(this.#inputTimeout);
      this.#inputTimeout = window.setTimeout(this.#read, INPUT_DELAY);
    },

    // The field loses the focus, for example by a click on Save
    onLeave: () => {
      window.clearTimeout(this.#inputTimeout);
      this.#read();
    },
  };

  #read = () => {
    let data;
    try {
      data = JSON.parse(this.ref.text.value);
      if (data?.constructor !== Object) {
        throw new Error('It has to be an object');
      }
    } catch (err) {
      this.$.onError(err.message);
      return;
    }
    this.$.onChange(data);
  };

  #isSame() {
    try {
      return JSON.stringify(JSON.parse(this.ref.text.value)) === JSON.stringify(this.$.data);
    } catch {
      return false;
    }
  }

  renderCallback() {
    this.sub('data', (data) => {
      window.clearTimeout(this.#inputTimeout);
      // The text that is being typed keeps its spaces
      if (data && !this.#isSame()) {
        this.ref.text.value = JSON.stringify(data, undefined, 2);
      }
    });
  }

  destroyCallback() {
    window.clearTimeout(this.#inputTimeout);
  }
}

CitJson.rootStyles = css`
cit-json {
  display: block;

  textarea {
    display: block;
    max-height: none;
    padding: var(--gap-mid);
    font: var(--text-min)/16px monospace;
    white-space: pre;
    color: var(--color-value);

    &[error] {
      color: var(--color-warning);
    }
  }

  [error-text] {
    margin-bottom: var(--gap-mid);
    font-size: var(--text-min);
    color: var(--color-warning);

    &[hidden] {
      display: none;
    }
  }
}
`;

CitJson.template = html`
<div error-text ${{'@hidden': '!error', textContent: 'error'}}></div>
<textarea ref="text" spellcheck="false" ${{'@error': '!!error', oninput: 'onInput', onchange: 'onLeave'}}></textarea>
`;

CitJson.reg('cit-json');
