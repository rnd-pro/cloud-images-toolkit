import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { getLanguageName } from '../../../iso/getLanguageName.js';
import { SUBTITLE_TYPES } from '../../../iso/subtitleFiles.js';
import { icon } from '../../icon.js';
import { getLibraryConfig } from '../../library.js';
import { getOtherServiceName } from '../../videoMove.js';

/** @type {Record<VideoSubtitleInfo['state'], (serviceName: string) => string>} */
const NOTES = {
  waiting: (name) => `${name} does not have them yet`,
  changed: (name) => `Changed, ${name} gets them in a minute`,
  old: (name) => `${name} has newer ones than this file`,
  none: (name) => `Only on ${name}, not on this computer`,
  missing: () => 'Only the old version of the video has them',
};

/**
 * @param {VideoSubtitleInfo} subtitle
 * @param {CloudImageDescriptor['state']} videoState
 * @param {string} serviceName
 * @param {string} oldServiceName - of a video that is not moved
 * @returns {string}
 */
function getNote({ state, error }, videoState, serviceName, oldServiceName) {
  if (error) {
    return error;
  }
  if (oldServiceName) {
    return state === 'waiting' || state === 'changed' ? `${serviceName} gets them after the move` : NOTES[state]?.(oldServiceName) || '';
  }
  return state === 'waiting' && videoState === 'processing' ? `${serviceName} gets them after the processing` : NOTES[state]?.(serviceName) || '';
}

/** Subtitles of the selected video, a click on a language shows them over the opened video */
export class CitVideoSubtitles extends Symbiote {

  init$ = {
    /** @type {{ id: string, name: string, fileName: string, note: string, isError: boolean, isShown: boolean, canShow: boolean }[]} */
    rows: [],
    hasError: false,

    onRowClick: (e) => {
      let row = e.target.closest('cit-subtitle');
      if (e.target.closest('button')) {
        this.$['^onSubtitlesDelete'](row.$.id);
      } else if (row?.$.canShow) {
        this.$['^onSubtitlesChoose'](row.$.id);
      }
    },

    onAdd: () => {
      this.ref.file.click();
    },

    onFileChoose: () => {
      let [file] = this.ref.file.files;
      if (file) {
        this.$['^onSubtitlesAdd'](file);
      }
      this.ref.file.value = '';
    },
  };

  #update = () => {
    let selection = this.$['^selection'];
    /** @type {VideoDescriptor | undefined} */
    let video = this.$['^images'][selection[0]];
    if (!isVideoId(this.$['^libraryId']) || selection.length !== 1 || !video) {
      return;
    }
    let subtitles = Object.entries(video.subtitles);
    let oldServiceName = getOtherServiceName(getLibraryConfig(this.$['^libraryId']), video.cdnId);
    this.$.rows = subtitles.map(([language, subtitle]) => ({
      id: language,
      name: getLanguageName(language),
      fileName: subtitle.path.split('/').pop(),
      note: getNote(subtitle, video.state, this.$['^serviceName'], oldServiceName),
      isError: Boolean(subtitle.error),
      isShown: language === this.$['^shownLanguage'],
      canShow: this.$['^canShowSubtitles'] && Boolean(subtitle.sha256),
    }));
    this.$.hasError = subtitles.some(([, { error }]) => Boolean(error));
  };

  renderCallback() {
    ['^selection', '^images', '^shownLanguage', '^canShowSubtitles'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.#update();
  }
}

CitVideoSubtitles.rootStyles = css`
cit-video-subtitles {
  display: grid;
  gap: var(--gap-mid);

  [rows]:empty {
    display: none;
  }

  [row] {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr) min-content;
    align-items: center;
    column-gap: var(--gap-mid);
    padding-left: 6px;
    border-radius: var(--radius-min);
    font-size: var(--text-min);
    line-height: 16px;

    &[can-show] {
      cursor: pointer;

      &:hover {
        background-color: rgba(255, 255, 255, .05);
      }
    }

    [shown] {
      color: var(--color-value);
    }

    [file] {
      overflow: hidden;
      text-align: right;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--color-quiet);
    }

    button {
      width: var(--row-size);
      height: var(--row-size);
      background: none;

      span {
        font-size: var(--icon-size-min);
      }
    }

    [note] {
      grid-column: 1 / -1;
      padding-bottom: 4px;

      &:empty {
        display: none;
      }

      &[wrong] {
        color: var(--color-warning);
      }
    }
  }
}
`;

CitVideoSubtitles.template = html`
<div rows itemize="rows" item-tag="cit-subtitle" ${{onclick: 'onRowClick'}}>
  <template>
    <div row ${{'@can-show': 'canShow'}}>
      <span ${{'@shown': 'isShown'}}>{{name}}</span>
      <span file ${{textContent: 'fileName', '@title': 'fileName'}}></span>
      <button round title="Delete">${icon('delete')}</button>
      <span note ${{textContent: 'note', '@wrong': 'isError'}}></span>
    </div>
  </template>
</div>
<div controls>
  <button ${{onclick: 'onAdd'}}>${icon('add')}Add subtitles</button>
  <button ${{'@hidden': '!hasError', onclick: '^onSubtitlesRetry'}}>${icon('refresh')}Try again</button>
</div>
<input ref="file" type="file" accept="${SUBTITLE_TYPES.map((type) => `.${type}`).join()}" hidden ${{onchange: 'onFileChoose'}}>
`;

CitVideoSubtitles.reg('cit-video-subtitles');
