import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { isOnOtherService } from '../../../iso/serviceConfig.js';
import { icon } from '../../icon.js';
import { getVersionList } from '../../getVersionList.js';
import { getLibraryConfig } from '../../library.js';
import { getOtherServiceName } from '../../videoMove.js';
import '../cit-preview/cit-preview.js';

const PREVIEW_WIDTH = 64;

/** CDN copies of the selected image, a click on an old one compares it with the current one */
export class CitVersions extends Symbiote {

  init$ = {
    /** @type {{ id: string, date: string, note: string, isCurrent: boolean, isChosen: boolean, content: string[], size: number }[]} */
    rows: [],
    canUse: false,
    canOpen: false,
    deleteText: '',

    onRowClick: (e) => {
      let row = e.target.closest('cit-version');
      if (row) {
        this.$['^onVersionSelect'](row.$.id);
      }
    },
  };

  #update = () => {
    let selection = this.$['^selection'];
    let image = this.$['^images'][selection[0]];
    if (selection.length !== 1 || !image?.oldVersions?.length) {
      this.$.rows = [];
      return;
    }
    let versionId = this.$['^versionId'];
    // A video service does not give the files back
    this.$.canUse = Boolean(versionId) && !isVideoId(this.$['^libraryId']);
    let videoCfg = getLibraryConfig(this.$['^libraryId']);
    let chosen = image.oldVersions.filter(({ cdnId }) => !versionId || cdnId === versionId);
    // CIT does not delete videos of the previous service
    let isForgetting = chosen.every((/** @type {CdnImageVersion} */ version) => isOnOtherService(videoCfg, version));
    this.$.canOpen = Boolean(versionId) && isVideoId(this.$['^libraryId']);
    this.$.deleteText = isForgetting ? `Remove ${versionId ? '' : 'old versions '}from the list` : versionId ? 'Delete' : 'Delete old versions';
    this.$.rows = getVersionList(image).map(({ cdnId, service, date, size, isCurrent }) => ({
      id: cdnId,
      date,
      note: isCurrent ? 'Current' : [size, getOtherServiceName(videoCfg, {
        cdnId,
        service,
      })].filter(Boolean).join(', '),
      isCurrent,
      isChosen: cdnId === versionId,
      content: [
        this.$['^getVersionPreview'](cdnId, PREVIEW_WIDTH),
      ],
      size: PREVIEW_WIDTH,
    }));
  };

  renderCallback() {
    ['^selection', '^images', '^versionId'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.#update();
  }
}

CitVersions.rootStyles = css`
cit-versions {
  display: flex;
  flex-direction: column;
  gap: var(--gap-mid);

  [rows] {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 320px;
    /* The frame of the chosen row is outside of it */
    margin: -2px;
    padding: 2px;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, .25) transparent;
  }

  cit-version {
    flex: none;
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    align-items: center;
    gap: var(--gap-mid);
    padding: 4px;
    border-radius: var(--radius-min);
    font-size: var(--text-min);
    line-height: 16px;
    cursor: pointer;

    &:hover {
      background-color: rgba(255, 255, 255, .05);
    }

    &:has([chosen]) {
      box-shadow: var(--shadow-selected);
    }

    cit-preview {
      height: 46px;
      background: var(--ground);
      border-radius: var(--radius-min);
      overflow: hidden;

      img {
        background: none;
      }
    }

    small {
      display: block;
      font-size: inherit;
      color: var(--color-quiet);

      &[current] {
        color: var(--color-value);
      }
    }
  }
}
`;

CitVersions.template = html`
<div rows itemize="rows" item-tag="cit-version" ${{onclick: 'onRowClick'}}>
  <template>
    <cit-preview ${{'$.size': 'size', '$.content': 'content'}}></cit-preview>
    <div ${{'@chosen': 'isChosen'}}>{{date}}<small ${{'@current': 'isCurrent'}}>{{note}}</small></div>
  </template>
</div>
<div controls grow>
  <button ${{'@hidden': '!canUse', '@disabled': '^isVersionBusy', onclick: '^onVersionUse'}}>${icon('check')}Use this version</button>
  <button ${{'@hidden': '!canOpen', '@disabled': '!^videoPageUrl', onclick: '^onVideoPageOpen'}}>${icon('open_in_new')}Open</button>
  <button ${{'@disabled': '^isVersionBusy', onclick: '^onVersionsDelete'}}>${icon('delete')}{{deleteText}}</button>
</div>
`;

CitVersions.reg('cit-versions');
