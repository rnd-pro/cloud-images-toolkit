import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { isOnOtherService } from '../../../iso/serviceConfig.js';
import { icon } from '../../icon.js';
import { getLanguageOptions } from '../../languages.js';
import { getLibraryConfig } from '../../library.js';
import '../cit-setting-list/cit-setting-list.js';

/** Language of a subtitle file. It is asked if the name of the file does not tell it, or if the video already has this language */
export class AddSubtitles extends Symbiote {

  /** @type {File} */
  #file;

  #language = '';

  init$ = {
    fileName: '',
    /** @type {import('../cit-setting-list/cit-setting-list.js').ListSetting[]} */
    settings: [],
    note: '',
    actionText: '',
    canSave: false,

    onSetting: (/** @type {string} */ id, /** @type {string} */ value) => {
      this.#language = value;
      this.#update();
    },

    onSave: () => {
      this.ref.dialog.close();
      this.$['^onSubtitlesSave'](this.#file, this.#language);
    },

    onCancel: () => {
      this.ref.dialog.close();
    },
  };

  /** @returns {Record<string, VideoSubtitleInfo>} */
  get #subtitles() {
    return this.$['^images'][this.$['^selection'][0]].subtitles;
  }

  #update() {
    let old = this.#subtitles[this.#language];
    let serviceName = this.$['^serviceName'];
    let { cdnId } = this.$['^images'][this.$['^selection'][0]];
    let isWaitingForMove = isOnOtherService(getLibraryConfig(this.$['^libraryId']), cdnId);
    this.$.settings = [
      {
        id: 'language',
        name: 'Language',
        control: 'select',
        options: {
          ...!this.#language && {
            '': 'Choose',
          },
          ...getLanguageOptions(this.#language),
        },
        value: this.#language,
      },
    ];
    this.$.note = old ? `It replaces ${old.path.split('/').pop()}, ${isWaitingForMove ? `and ${serviceName} gets it after the move` : `here and on ${serviceName}`}.` : '';
    this.$.actionText = old ? 'Replace' : 'Add';
    this.$.canSave = Boolean(this.#language);
  }

  /**
   * @param {File} file
   * @param {string} language - from its name, can be empty
   */
  open(file, language) {
    let languages = Object.keys(getLanguageOptions());
    let usual = navigator.languages.flatMap((name) => [
      name,
      name.split('-')[0],
    ]).find((name) => languages.includes(name) && !this.#subtitles[name]);
    this.#file = file;
    this.#language = language || usual || '';
    this.$.fileName = file.name;
    this.#update();
    this.ref.dialog.showModal();
  }
}

AddSubtitles.rootStyles = css`
cit-add-subtitles {
  position: absolute;

  dialog {
    width: 360px;

    > div {
      display: grid;
      gap: var(--gap-mid);
      padding: 14px 16px;
    }
  }

  [note] {
    font-size: var(--text-min);
    line-height: 16px;
    color: var(--color-warning);

    &:empty {
      display: none;
    }
  }
}
`;

AddSubtitles.template = html`
<dialog window ref="dialog">
  <header>
    <div>Subtitles <b>{{fileName}}</b></div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div>
    <cit-setting-list ${{'$.settings': 'settings', '$.onChange': 'onSetting'}}></cit-setting-list>
    <div note ${{textContent: 'note'}}></div>
  </div>
  <footer>
    <button ${{onclick: 'onCancel'}}>Cancel</button>
    <button accent ${{'@disabled': '!canSave', onclick: 'onSave'}}>{{actionText}}</button>
  </footer>
</dialog>
`;

AddSubtitles.reg('cit-add-subtitles');
