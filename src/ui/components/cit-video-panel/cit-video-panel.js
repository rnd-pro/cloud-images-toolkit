import Symbiote from '@symbiotejs/symbiote';
import { getCollectionIndex, isVideoId } from '../../../iso/collectionId.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getPlayerCode, getPlayerNote } from '../../../iso/getPlayerCode.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getPageUrl, isOnOtherService } from '../../../iso/serviceConfig.js';
import { getCommonValue } from '../../getFacts.js';
import { getLibraryConfig, getServiceOf, getVideoService } from '../../library.js';
import { initBlocks } from '../../initBlocks.js';
import { withNewImages } from '../../newImages.js';
import { showReport } from '../../showReport.js';
import { getMovePlan, getSelectionMoveText } from '../../videoMove.js';
import { getCommonVideoFacts, getUploadChangedText, getVideoFacts, getVideoFolderFacts } from '../../videoFacts.js';
import '../cit-facts/cit-facts.js';
import '../cit-image-meta/cit-image-meta.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import '../cit-versions/cit-versions.js';
import '../cit-video-cover/cit-video-cover.js';
import '../cit-video-subtitles/cit-video-subtitles.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const MAX_THUMBS = 10;

const DOCS_URL = 'https://github.com/rnd-pro/cloud-images-toolkit/blob/main/docs/';

/** @type {Record<VideoVisibility, string>} */
const VISIBILITY_NOTES = {
  private: 'Only you. Pages show an error instead of it',
  unlisted: 'Everybody with the link, and visitors of your pages',
  public: 'Everybody. YouTube shows it on your channel and in the search',
};

/** Details of the selected videos, or of the opened folder if nothing is selected */
export class VideoPanel extends Symbiote {

  init$ = {
    caption: '',
    subject: '',
    hasSelection: false,
    isOne: false,
    versionCount: 0,
    previewSize: PREVIEW_SIZE,
    /** @type {string[]} */
    previewContent: [],
    hasPreview: false,
    /** @type {{ content: string[], size: number }[]} */
    thumbs: [],
    hasThumbs: false,
    error: '',
    /** @type {import('../../getFacts.js').Fact[]} */
    facts: [],
    hasFacts: false,
    canCheck: false,
    moveText: '',
    canMove: false,
    changedText: '',
    changedAction: '',
    hasVisibility: false,
    visibilityNote: '',
    pageUrl: '',
    pageName: '',
    playerCode: '',
    playerNote: '',
    accountName: '',
    accountText: '',
    canChangeAccount: false,
    needsHelp: false,
    helpUrl: '',

    onVisibilityClick: (e) => {
      let visibility = e.target.getAttribute('visibility');
      if (visibility && !e.target.hasAttribute('current')) {
        this.$['^onVisibilityChange'](visibility);
      }
    },

    onPageOpen: () => {
      window.open(this.$.pageUrl, '_blank', 'noopener');
    },

    onLinkCopy: () => {
      this.#copy(this.$.pageUrl, 'Link');
    },

    onCodeCopy: () => {
      this.#copy(this.$.playerCode, 'Embed code');
    },
  };

  constructor() {
    super();
    this.setAttribute('ui-ctx', 'video');
  }

  get #cfg() {
    return getLibraryConfig(this.$['^libraryId']);
  }

  /** @returns {string[]} */
  get #selection() {
    return this.$['^selection'].filter((imgPath) => Object.hasOwn(this.$['^images'], imgPath));
  }

  /**
   * @param {string} text
   * @param {string} name
   */
  async #copy(text, name) {
    await navigator.clipboard.writeText(text);
    this.$['^message'] = `${name} copied to clipboard.`;
  }

  #showFolder() {
    let folder = this.$['^folder'];
    this.$.caption = 'Folder';
    this.$.subject = folder.split('/').at(-2);
    this.$.facts = getVideoFolderFacts(withNewImages(this.$['^images'], this.$['^tasks']), folder);
  }

  /** @param {string} imgPath */
  #showVideo(imgPath) {
    let video = this.$['^images'][imgPath];
    this.$.subject = imgPath.split('/').pop();
    this.$.facts = getVideoFacts(imgPath, video, getSrcFolder(this.#cfg));
    this.$.playerCode = getPlayerCode(imgPath, video, this.#cfg, getLibraryConfig(getCollectionIndex(this.$['^libraryId'])));
    this.$.pageUrl = getPageUrl(this.#cfg, video);
    this.$.pageName = getServiceOf(this.$['^libraryId'], video).name;
    this.$.playerNote = this.$.playerCode ? getPlayerNote(video, this.#cfg) : `The config has no settings of ${this.$.pageName} any more, so there are no links`;
  }

  /** @param {CloudImageDescriptor[]} videos */
  #showVisibility(videos) {
    let visibility = getCommonValue(videos.map((video) => video.visibility));
    let { visibilities, isPrivateClosed } = getVideoService(this.$['^libraryId']);
    this.$.hasVisibility = videos.length > 0
      && visibilities.length > 0
      && !videos.some((video) => isOnOtherService(this.#cfg, video));
    this.$.visibilityNote = visibility === 'private' && isPrivateClosed ? 'Nobody. Pages show an error instead of it' : VISIBILITY_NOTES[visibility] || '';
    this.ref.visibility.querySelectorAll('button').forEach((/** @type {HTMLButtonElement} */ button) => {
      let value = /** @type {VideoVisibility} */ (button.getAttribute('visibility'));
      button.hidden = !visibilities.includes(value);
      button.toggleAttribute('current', value === visibility);
      button.disabled = this.$['^isVisibilityBusy'];
    });
  }

  /** @param {CloudImageDescriptor[]} videos */
  #showChanged(videos) {
    // The move uploads the changed file too
    let { length } = videos.filter((video) => video.localFile === 'changed' && !isOnOtherService(this.#cfg, video));
    let isUploading = this.#selection.some((imgPath) => ['waiting', 'running'].includes(this.$['^tasks'].get(imgPath)?.state));
    this.$.changedAction = getUploadChangedText(length);
    this.$.changedText = !length || isUploading ? '' : `${this.$['^serviceName']} can not replace a video. The new one gets another link, the old one stays until you delete it.`;
  }

  #showMove() {
    let plan = getMovePlan(this.$['^images'], this.#selection, this.#cfg, this.$['^tasks']);
    this.$.moveText = getSelectionMoveText(plan, this.#selection.length);
    this.$.canMove = plan.movable.length > 0 && !this.$['^needsSignIn'];
  }

  #showAccount = () => {
    /** @type {VideoAccount | null} */
    let account = this.$['^account'];
    if (!account || this.$['^selection'].length || !isVideoId(this.$['^libraryId'])) {
      this.$.accountText = '';
      return;
    }
    let { name, hasSignIn } = getVideoService(this.$['^libraryId']);
    let { isConnected, canSignIn, error } = account;
    let connectedText = hasSignIn
      ? 'New videos are uploaded to this channel, unlisted'
      : `New videos are uploaded here${this.#cfg.customVideoService ? '' : ', everybody with the address can watch them'}`;
    this.$.accountName = account.name || '';
    this.$.accountText = isConnected ? connectedText : error || 'Connect your channel to upload videos';
    this.$.canChangeAccount = isConnected && hasSignIn;
    this.$.needsHelp = !isConnected && !canSignIn;
    this.$.helpUrl = `${DOCS_URL}${this.#cfg.customVideoService ? 'own-services.md#videos' : `videos.md#videos-on-${name.toLowerCase().replaceAll(' ', '-')}`}`;
  };

  #update = () => {
    if (!isVideoId(this.$['^libraryId'])) {
      return;
    }
    let selection = this.#selection;
    let size = selection.length;
    let videos = selection.map((imgPath) => this.$['^images'][imgPath]);
    let versionId = this.$['^versionId'];
    let oldCount = size === 1 && videos[0].oldVersions?.length || 0;

    this.$.caption = 'Selected';
    this.$.canCheck = false;
    if (!size && this.$['^isProblemsOpen']) {
      showReport(this.$);
    } else if (!size) {
      this.#showFolder();
    } else if (size === 1) {
      this.#showVideo(selection[0]);
    } else {
      this.$.subject = getCountText(size, 'video');
      this.$.facts = getCommonVideoFacts(videos);
    }
    this.#showVisibility(videos);
    this.#showMove();
    this.#showChanged(videos);
    this.$.error = size === 1 && (this.$['^tasks'].get(selection[0])?.error || videos[0].error) || '';
    this.$.hasSelection = size > 0;
    this.$.hasFacts = this.$.facts.length > 0;
    this.$.isOne = size === 1;
    this.$.versionCount = oldCount && oldCount + 1;
    // There is no cover before the end of the processing
    this.$.hasPreview = size === 1 && Boolean(this.$['^getPreview'](selection[0], PREVIEW_SIZE));
    this.$.previewContent = size !== 1 ? [] : versionId ? [this.$['^getVersionPreview'](versionId, PREVIEW_SIZE)] : selection;
    this.$.hasThumbs = size > 1;
    this.$.thumbs = size > 1 ? selection.slice(0, MAX_THUMBS).map((imgPath) => ({
      content: [imgPath],
      size: 60,
    })) : [];
  };

  renderCallback() {
    initBlocks(this);

    this.sub('^selection', this.#update);
    ['^images', '^tasks', '^versionId', '^isVisibilityBusy', '^isProblemsOpen', '^report', '^checkProgress', '^needsSignIn'].forEach((name) => {
      this.sub(name, this.#update, false);
    });

    ['^account', '^selection'].forEach((name) => {
      this.sub(name, this.#showAccount);
    });
  }
}

VideoPanel.rootStyles = styles;
VideoPanel.template = template;

VideoPanel.reg('cit-video-panel');
