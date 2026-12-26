import Symbiote, { html, css } from '@symbiotejs/symbiote';

const INPUT_DELAY = 400;

/** @param {string} json */
function parseObject(json) {
  let data = JSON.parse(json);
  if (data?.constructor !== Object || typeof data.imsType !== 'string') {
    throw new Error('It has to be an object with "imsType"');
  }
  return data;
}

/** All data of the opened widget as text */
export class WidgetJson extends Symbiote {

  /** @type {number} */
  #inputTimeout;

  init$ = {
    onInput: () => {
      window.clearTimeout(this.#inputTimeout);
      this.#inputTimeout = window.setTimeout(this.#read, INPUT_DELAY);
    },

    // The field loses the focus, for example by a click on Save
    onChange: () => {
      window.clearTimeout(this.#inputTimeout);
      this.#read();
    },
  };

  #read = () => {
    try {
      this.$['^onWidgetChange'](parseObject(this.ref.text.value), 'json');
    } catch (err) {
      this.$['^onWidgetError'](err.message);
    }
  };

  #isSame() {
    try {
      return JSON.stringify(JSON.parse(this.ref.text.value)) === JSON.stringify(this.$['^widget']);
    } catch {
      return false;
    }
  }

  renderCallback() {
    this.sub('^widget', (widget) => {
      window.clearTimeout(this.#inputTimeout);
      // The text that is being typed keeps its spaces
      if (widget && !this.#isSame()) {
        this.ref.text.value = JSON.stringify(widget, undefined, 2);
      }
    });
  }

  destroyCallback() {
    window.clearTimeout(this.#inputTimeout);
  }
}

WidgetJson.rootStyles = css`
cit-widget-json {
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

WidgetJson.template = html`
<div error-text ${{'@hidden': '!^widgetError', textContent: '^widgetError'}}></div>
<textarea ref="text" spellcheck="false" ${{'@error': '!!^widgetError', oninput: 'onInput', onchange: 'onChange'}}></textarea>
`;

WidgetJson.reg('cit-widget-json');
