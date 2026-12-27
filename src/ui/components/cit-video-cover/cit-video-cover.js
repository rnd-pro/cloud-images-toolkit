import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { isCoverWaiting } from '../../../iso/isCoverWaiting.js';
import { isOnOtherService } from '../../../iso/serviceConfig.js';
import { icon } from '../../icon.js';
import { getLibraryConfig, getServiceOf, getVideoService } from '../../library.js';
import { formatMoment } from '../../videoFacts.js';
import '../cit-preview/cit-preview.js';

const PREVIEW_WIDTH = 92;

/** The cover of the selected video */
export class CitVideoCover extends Symbiote {

  init$ = {
    title: '',
    name: '',
    /** @type {string[]} */
    content: [],
    size: PREVIEW_WIDTH,
    note: '',
    error: '',
    canUseFrame: false,
    frameHint: '',
  };

  #update = () => {
    let selection = this.$['^selection'];
    /** @type {CloudImageDescriptor | undefined} */
    let video = this.$['^images'][selection[0]];
    if (!isVideoId(this.$['^libraryId']) || selection.length !== 1 || !video?.cdnId) {
      return;
    }
    let { cover, state, cdnId } = video;
    let libraryId = this.$['^libraryId'];
    let isWaitingForMove = isOnOtherService(getLibraryConfig(libraryId), cdnId);
    let service = this.$['^serviceName'];
    let isBusy = this.$['^isCoverBusy'];
    let hasFrame = Boolean(this.$['^openedId'] && this.$['^videoFile']?.url);
    this.$.title = !cover ? `Chosen by ${getServiceOf(libraryId, cdnId).name}` : cover.time === undefined ? 'Image' : `Frame at ${formatMoment(cover.time)}`;
    this.$.name = cover?.imgPath.split('/').pop() || '';
    this.$.content = selection;
    this.$.error = !isBusy && cover?.error || '';
    this.$.note = isBusy ? 'Saving the cover' : this.$.error || !isCoverWaiting(video) ? '' : `${service} ${isWaitingForMove ? 'gets it after the move' : state === 'processing' ? 'gets it after the processing' : 'does not have it yet'}`;
    if (!this.$.note && !this.$.error && cover && cover.time === undefined && !getVideoService(libraryId).hasCoverUpload) {
      this.$.note = `Widgets and pages show it. ${service} takes no images, so its own page shows a frame`;
    }
    this.$.canUseFrame = hasFrame && !isBusy;
    this.$.frameHint = hasFrame ? '' : 'Open a video that is on this computer to choose its frame';
  };

  renderCallback() {
    ['^selection', '^images', '^isCoverBusy', '^openedId', '^videoFile'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.#update();
  }
}

CitVideoCover.rootStyles = css`
cit-video-cover {
  display: grid;
  gap: var(--gap-mid);

  [cover] {
    display: grid;
    grid-template-columns: 92px minmax(0, 1fr);
    align-items: center;
    gap: var(--gap-mid);
    font-size: var(--text-min);
    line-height: 18px;
  }

  cit-preview {
    height: 52px;
    background: var(--ground);
    border-radius: var(--radius-min);
    overflow: hidden;

    img {
      background: none;
    }
  }

  [name] {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--color-quiet);
  }

  [note][hidden] {
    display: none;
  }
}
`;

CitVideoCover.template = html`
<div cover>
  <cit-preview ${{'$.size': 'size', '$.content': 'content'}}></cit-preview>
  <div>
    <div>{{title}}</div>
    <div name ${{textContent: 'name', '@title': 'name'}}></div>
  </div>
</div>
<div note ${{'@hidden': '!note'}}>{{note}}</div>
<div error ${{'@hidden': '!error'}}>{{error}}</div>
<div controls>
  <span ${{'@title': 'frameHint'}}><button ${{'@disabled': '!canUseFrame', onclick: '^onCoverFrame'}}>${icon('flag')}Use this frame</button></span>
  <button ${{'@disabled': '^isCoverBusy', onclick: '^onCoverChoose'}}>${icon('imagesmode')}Image...</button>
  <button ${{'@hidden': '!error', onclick: '^onCoverRetry'}}>${icon('refresh')}Try again</button>
</div>
`;

CitVideoCover.reg('cit-video-cover');
