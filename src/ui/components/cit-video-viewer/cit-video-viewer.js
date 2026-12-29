import Symbiote, { html } from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { getPlayerUrl, isClosed } from '../../../iso/serviceConfig.js';
import { getLocalUrl } from '../../getLocalUrl.js';
import { icon } from '../../icon.js';
import { getZoomText } from '../../imageView.js';
import { getLibraryConfig, getServiceOf, getShownVersion } from '../../library.js';
import { StageView } from '../../StageView.js';
import { VideoPlayer } from '../../VideoPlayer.js';
import { styles } from './css.js';

/**
 * What is shown for a video: the local file, the file of the service, its player, or only the reason why there is nothing to play
 * @typedef {Object} VideoSource
 * @property {string} [fileUrl]
 * @property {string} [playerUrl]
 * @property {string} [text]
 * @property {string} [note] - why the local file is not used
 */

/** @type {Record<string, string>} */
const FILE_PROBLEMS = {
  none: 'The file is not on this computer',
  old: 'The file on this computer is older than the video',
};

/** The opened video. A file is shown frame by frame and with zoom */
export class VideoViewer extends Symbiote {

  /** @type {VideoPlayer | null} Only for a file */
  player = null;

  /** @type {StageView} */
  #stage;

  #videoId = '';
  #fileUrl = '';

  /**
   * Files of the opened video that the browser can not play
   * @type {Set<string>}
   */
  #unsupportedUrls = new Set();

  init$ = {
    hasFile: false,
    playerUrl: '',
    text: '',
  };

  /** @param {number} direction - 1 for a larger scale, -1 for a smaller one */
  zoomBy(direction) {
    this.#stage.zoomBy(direction);
  }

  zoomToFit() {
    this.#stage.zoomToFit();
  }

  zoomToActualSize() {
    this.#stage.zoomToActualSize();
  }

  /** @returns {CloudImageDescriptor | undefined} */
  get #video() {
    return this.$['^images'][this.#videoId];
  }

  /** @returns {VideoSource} */
  #getSource() {
    let { cdnId, srcFormat, localFile, state, error, visibility, fileUrl } = this.#video;
    let libraryId = this.$['^libraryId'];
    let versionId = this.$['^versionId'];
    let { name: service } = getServiceOf(libraryId, getShownVersion(this.#video, versionId));
    let localUrl = getLocalUrl(libraryId, this.#videoId, {
      // A new file has the same path
      file: localFile || cdnId,
    });
    let isUnsupported = this.#unsupportedUrls.has(localUrl);
    let problem = versionId ? 'This is an old version' : isUnsupported ? `This browser can not play the ${srcFormat} file` : FILE_PROBLEMS[localFile];
    if (!problem) {
      return {
        fileUrl: localUrl,
      };
    }
    if (state && !versionId) {
      return {
        text: `${problem}. ${state === 'failed' ? error : 'The video can be watched after the processing'}`,
      };
    }
    // An old version can be on another service
    if (visibility === 'private' && service === getServiceOf(libraryId, this.#video).name) {
      let rule = isClosed(getLibraryConfig(libraryId), this.#video) ? 'nobody can watch private videos' : 'private videos can be watched only';
      return {
        text: `${problem}, and ${rule} on ${service}`,
      };
    }
    let note = `${problem}, ${service} plays it`;
    if (fileUrl && !versionId && !this.#unsupportedUrls.has(fileUrl)) {
      return {
        fileUrl,
        note,
      };
    }
    let playerUrl = getPlayerUrl(getLibraryConfig(libraryId), getShownVersion(this.#video, versionId));
    return playerUrl ? {
      playerUrl,
      note,
    } : {
      text: `${problem}, and the config has no settings of ${service} any more`,
    };
  }

  #showView = () => {
    let { view, size } = this.#stage;
    if (!view) {
      return;
    }
    Object.entries({
      x: view.x,
      y: view.y,
      width: size.width * view.scale,
      height: size.height * view.scale,
    }).forEach(([name, value]) => {
      this.style.setProperty(`--${name}`, `${value}px`);
    });
    this.$['^zoom'] = getZoomText(view);
  };

  #closeFile() {
    this.#fileUrl = '';
    this.player?.close();
    this.player = null;
    this.ref.picture.querySelector('video')?.remove();
    this.#stage.close();
    this.$.hasFile = false;
    this.$['^isVideoPlaying'] = false;
    this.$['^videoFile'] = null;
    this.$['^zoom'] = '';
  }

  /** @param {string} fileUrl */
  #openFile(fileUrl) {
    // The same video after a change of its file
    let startTime = this.player?.time || 0;
    this.#closeFile();
    this.#fileUrl = fileUrl;
    let video = document.createElement('video');
    // The frames of a video from another site can be read only with it
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.preload = 'auto';
    video.muted = this.$['^isVideoMuted'];
    video.src = fileUrl;
    this.ref.picture.prepend(video);
    let player = new VideoPlayer(video, (time) => {
      if (player === this.player) {
        this.$['^videoTime'] = time;
      }
    });
    this.player = player;
    player.length = this.#video.duration || 0;

    let showLength = () => {
      // Some recorded files do not have it
      player.length = Number.isFinite(video.duration) ? video.duration : this.#video?.duration || 0;
      this.$['^videoFile'] = {
        url: fileUrl,
        length: player.length,
      };
    };
    let onUnsupported = () => {
      if (player === this.player) {
        this.#unsupportedUrls.add(fileUrl);
        this.#update();
      }
    };
    video.onloadedmetadata = () => {
      if (!video.videoWidth) {
        onUnsupported();
        return;
      }
      showLength();
      this.#stage.open({
        width: video.videoWidth,
        height: video.videoHeight,
      });
      this.#stage.update();
      if (startTime) {
        player.seek(startTime);
      }
      video.ondurationchange = showLength;
    };
    video.onerror = onUnsupported;
    ['play', 'pause'].forEach((name) => {
      video.addEventListener(name, () => {
        if (player === this.player) {
          this.$['^isVideoPlaying'] = !video.paused;
        }
      });
    });

    this.$.hasFile = true;
    this.$['^videoTime'] = startTime;
    this.$['^videoFile'] = {
      url: '',
      length: player.length,
    };
  }

  #update = () => {
    let openedId = isVideoId(this.$['^libraryId']) ? this.$['^openedId'] : '';
    if (openedId !== this.#videoId) {
      this.#closeFile();
      this.#unsupportedUrls.clear();
      this.#videoId = openedId;
    }
    let { fileUrl = '', playerUrl = '', text = '', note = '' } = this.#video ? this.#getSource() : {};
    if (!fileUrl) {
      this.#closeFile();
    } else if (fileUrl !== this.#fileUrl) {
      this.#openFile(fileUrl);
    }
    this.style.setProperty('--ratio', this.#video?.aspectRatio || '16/9');
    this.$['^videoNote'] = note;
    this.set$({
      playerUrl,
      text,
    });
  };

  renderCallback() {
    this.#stage = new StageView(this, {
      onChange: this.#showView,
    });

    this.sub('playerUrl', (url) => {
      // Without the address of the page YouTube shows an error, and the other services can have a list of allowed sites
      this.ref.player.replaceChildren(...url ? [
        Object.assign(document.createElement('iframe'), {
          src: url,
          title: this.$['^videoServiceName'],
          referrerPolicy: 'strict-origin-when-cross-origin',
          allow: 'encrypted-media; picture-in-picture',
          allowFullscreen: true,
        }),
      ] : []);
    });

    ['^openedId', '^images', '^versionId'].forEach((name) => {
      this.sub(name, this.#update, false);
    });

    this.sub('^isVideoMuted', (isMuted) => {
      let video = this.ref.picture.querySelector('video');
      if (video) {
        video.muted = isMuted;
      }
    }, false);

    this.ref.picture.onclick = () => {
      if (!this.#stage.isMoved) {
        this.$['^onVideoPlay']();
      }
    };
  }

  destroyCallback() {
    this.#closeFile();
    this.#stage.destroy();
  }
}

VideoViewer.rootStyles = styles;
VideoViewer.template = html`
<div picture ref="picture" ${{'@hidden': '!hasFile'}}>
  <div subtitles><span ${{textContent: '^subtitleText'}}></span></div>
</div>
<div player ref="player" ${{'@hidden': '!playerUrl'}}></div>
<div empty-state ${{'@hidden': '!text'}}>
  ${icon('movie')}
  <div sub>{{text}}</div>
  <button ${{'@hidden': '!^videoPageUrl', onclick: '^onVideoPageOpen'}}>${icon('open_in_new')}{{^videoServiceName}}</button>
</div>
`;

VideoViewer.reg('cit-video-viewer');
