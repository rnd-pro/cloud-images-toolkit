import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

const SHOW_TIME = 4000;

/** Errors of the dashboard and of the server start with it */
const ERROR_MARK = '🔴';

/** Short texts over the images. Errors stay until they are closed */
export class CitMessages extends Symbiote {

  #lastId = 0;

  init$ = {
    /** @type {{ id: number, text: string, icon: string, isError: boolean }[]} */
    rows: [],

    onRowClose: (e) => {
      this.#remove(e.target.closest('cit-message').$.id);
    },
  };

  /** @param {number} id */
  #remove(id) {
    this.$.rows = this.$.rows.filter((row) => row.id !== id);
  }

  renderCallback() {
    this.sub('^message', (/** @type {string} */ message) => {
      if (!message) {
        return;
      }
      let isError = message.startsWith(ERROR_MARK);
      let text = message.replaceAll(ERROR_MARK, '').trim();
      let id = ++this.#lastId;
      this.$.rows = [
        ...this.$.rows.filter((row) => row.text !== text),
        {
          id,
          text,
          icon: isError ? 'error' : 'check',
          isError,
        },
      ];
      if (!isError) {
        window.setTimeout(() => this.#remove(id), SHOW_TIME);
      }
    });
  }
}

CitMessages.rootStyles = css`
cit-messages {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  max-width: min(520px, 100% - 24px);
  max-height: calc(100% - 24px);
  overflow: auto;

  /* Nothing may lie over the player of a video service */
  cit-dropzone:has(iframe) + & {
    position: static;
    align-self: flex-end;
    margin: 0 12px;

    &:has(cit-message) {
      margin: 8px 12px;
    }
  }

  cit-message {
    display: grid;
    grid-template-columns: var(--icon-size-min) minmax(0, 1fr) var(--ui-size-min);
    align-items: center;
    gap: var(--gap-mid);
    flex: none;
    padding: 5px 5px 5px 12px;
    background-color: var(--color-1);
    border-radius: var(--radius-mid);
    line-height: 18px;
    overflow-wrap: anywhere;
    transition: opacity .2s;

    @starting-style {
      opacity: 0;
    }

    > .material-symbols-outlined {
      font-size: var(--icon-size-min);
      color: var(--color-value);

      &[error] {
        color: var(--color-warning);
      }
    }
  }

  button[round] {
    width: var(--ui-size-min);
    height: var(--ui-size-min);

    span {
      font-size: var(--icon-size-min);
    }
  }
}
`;

CitMessages.template = html`
<div style="display: contents" itemize="rows" item-tag="cit-message">
  <template>
    <span class="material-symbols-outlined" ${{'@error': 'isError'}}>{{icon}}</span>
    <div>{{text}}</div>
    <button round title="Close" ${{onclick: '^onRowClose'}}>${icon('close')}</button>
  </template>
</div>
`;

CitMessages.reg('cit-messages');
