import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import '../cit-preview/cit-preview.js';

const MAX_THUMBS = 12;
const THUMB_SIZE = 80;

/**
 * @typedef {Object} QuestionFact
 * @property {string} icon
 * @property {string} text
 * @property {boolean} [isWarning]
 */

/**
 * @typedef {Object} Question
 * @property {string} title
 * @property {string} [subject] - what the action changes
 * @property {string[]} [pictures] - image paths or URLs
 * @property {QuestionFact[]} [facts]
 * @property {string} [text]
 * @property {string} actionText
 * @property {string} [cancelText]
 * @property {boolean} [isDangerous] - something is lost
 */

/** A question before an action. "Cancel" has the focus, so Enter does not delete by accident */
export class CitQuestion extends Symbiote {

  /** @type {((isAgreed: boolean) => void) | null} */
  #answer = null;

  init$ = {
    title: '',
    subject: '',
    /** @type {{ content: string[], size: number }[]} */
    thumbs: [],
    hasThumbs: false,
    moreText: '',
    /** @type {QuestionFact[]} */
    facts: [],
    text: '',
    actionText: '',
    cancelText: '',
    isDangerous: false,

    onAgree: () => {
      this.#finish(true);
      this.ref.dialog.close();
    },

    onCancel: () => {
      this.ref.dialog.close();
    },

    onClose: () => {
      // The event is late, the next question can be here already
      if (!this.ref.dialog.open) {
        this.#finish(false);
      }
    },
  };

  /** @param {boolean} isAgreed */
  #finish(isAgreed) {
    this.#answer?.(isAgreed);
    this.#answer = null;
  }

  /**
   * @param {Question} question
   * @returns {Promise<boolean>}
   */
  ask({ title, subject = '', pictures = [], facts = [], text = '', actionText, cancelText = 'Cancel', isDangerous = false }) {
    this.#finish(false);
    this.$.title = title;
    this.$.subject = subject;
    this.$.thumbs = pictures.slice(0, MAX_THUMBS).map((picture) => ({
      content: [
        picture,
      ],
      size: THUMB_SIZE,
    }));
    this.$.hasThumbs = pictures.length > 0;
    this.$.moreText = pictures.length > MAX_THUMBS ? `and ${pictures.length - MAX_THUMBS} more` : '';
    this.$.facts = facts.map(({ isWarning = false, ...fact }) => ({
      ...fact,
      isWarning,
    }));
    this.$.text = text;
    this.$.actionText = actionText;
    this.$.cancelText = cancelText;
    this.$.isDangerous = isDangerous;
    if (!this.ref.dialog.open) {
      this.ref.dialog.showModal();
    }
    return new Promise((resolve) => {
      this.#answer = resolve;
    });
  }
}

CitQuestion.rootStyles = css`
cit-question {
  position: absolute;

  dialog {
    width: 480px;

    > div {
      display: grid;
      gap: var(--gap-mid);
      padding: 14px 16px;
      line-height: 18px;
      color: var(--color-text);
    }
  }

  [thumbs] {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 4px;

    cit-preview {
      height: 56px;
      background: var(--color-1);
      border-radius: var(--radius-min);
      overflow: hidden;
    }
  }

  [more] {
    margin-top: -4px;
    font-size: var(--text-min);
    color: var(--color-quiet);
  }

  [facts] {
    display: grid;
    gap: 6px;
  }

  cit-question-fact {
    display: grid;
    grid-template-columns: var(--icon-size-min) minmax(0, 1fr);
    gap: 8px;
    overflow-wrap: anywhere;

    .material-symbols-outlined {
      font-size: var(--icon-size-min);
      color: var(--color-quiet);
    }

    &:has([warning]) * {
      color: var(--color-warning);
    }
  }

  [more],
  [text],
  [facts] {
    &:empty {
      display: none;
    }
  }
}
`;

CitQuestion.template = html`
<dialog window ref="dialog" ${{onclose: 'onClose'}}>
  <header>
    <div>{{title}} <b>{{subject}}</b></div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div>
    <div thumbs itemize="thumbs" item-tag="cit-preview" ${{'@hidden': '!hasThumbs'}}></div>
    <div more ${{textContent: 'moreText'}}></div>
    <div text ${{textContent: 'text'}}></div>
    <div facts itemize="facts" item-tag="cit-question-fact">
      <template>
        <span class="material-symbols-outlined">{{icon}}</span>
        <div ${{'@warning': 'isWarning', textContent: 'text'}}></div>
      </template>
    </div>
  </div>
  <footer>
    <button autofocus ${{onclick: 'onCancel'}}>{{cancelText}}</button>
    <button ${{'@danger': 'isDangerous', '@accent': '!isDangerous', onclick: 'onAgree'}}>{{actionText}}</button>
  </footer>
</dialog>
`;

CitQuestion.reg('cit-question');
