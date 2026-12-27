import Symbiote, { html } from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { icon } from '../../icon.js';
import { getActualScale, getFullSize, getVisiblePart, getZoomText, isSameSize } from '../../imageView.js';
import { StageView } from '../../StageView.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import '../cit-version-compare/cit-version-compare.js';
import { styles } from './css.js';

/** Place of the image, also for an old version that is compared with it */
const PLACE = ['--x', '--y', '--width', '--height'];

/** Large files are loaded when the image and the zoom do not change any more */
const DETAILS_DELAY = 150;

const MAX_LOADING = 4;

/** Neighbours that are loaded in advance */
const NEXT_STEPS = [1, 2, -1];
const NEXT_STEPS_PLAYING = [1, 2, 3, 4, 5, 6];

/** The opened image: zoom and movement */
export class ImageViewer extends Symbiote {

  #imgPath = '';
  #src = '';

  /** Tells if the opened image is replaced */
  #previewSrc = '';

  /** @type {HTMLImageElement} */
  #picture = null;

  /** @type {HTMLImageElement[]} */
  #loading = [];

  /**
   * Pictures by their URLs
   * @type {Map<string, HTMLImageElement>}
   */
  #neighbours = new Map();

  /** @type {number} */
  #detailsTimeout;

  /** @type {StageView} */
  #stage;

  /** CDN ID of the version that is shown */
  versionId = '';

  init$ = {
    isBroken: false,
  };

  #showView = () => {
    let { view, size, stage } = this.#stage;
    if (!view) {
      return;
    }
    [view.x, view.y, size.width * view.scale, size.height * view.scale].forEach((value, index) => {
      this.style.setProperty(PLACE[index], `${value}px`);
    });
    if (!this.$['^isEditorShown']) {
      this.$['^visiblePart'] = getVisiblePart(view, size, stage);
      this.$['^zoom'] = getZoomText(view);
    }
    this.#planDetails();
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

  /**
   * @param {number} x - point of the image for the middle of the stage, from 0 to 1
   * @param {number} y
   */
  moveTo(x, y) {
    this.#stage.moveTo(x, y);
  }

  /** @param {HTMLImageElement[]} pictures */
  #cancel(pictures) {
    pictures.forEach((picture) => {
      picture.onload = null;
      picture.onerror = null;
      picture.src = '';
    });
  }

  /** @param {string} imgPath */
  #open(imgPath) {
    this.#previewSrc = this.$['^getPreview'](imgPath, PREVIEW_SIZE);
    this.#load(imgPath, this.#previewSrc);
  }

  /**
   * While an object turns, the pictures appear as they are loaded, and the last one is always loaded
   * @param {string} imgPath
   * @param {string} src
   */
  #load(imgPath, src) {
    if (this.#loading.length === MAX_LOADING) {
      this.#cancel(this.#loading.splice(-1));
    }
    let picture = new Image();
    picture.draggable = false;
    picture.decoding = 'sync';
    picture.onload = () => {
      this.#cancel(this.#loading.splice(0, this.#loading.indexOf(picture)));
      this.#loading.shift();
      this.#show(imgPath, src, picture);
    };
    picture.onerror = () => {
      this.#loading.splice(this.#loading.indexOf(picture), 1);
      if (imgPath === this.$['^openedId'] && imgPath !== this.#imgPath) {
        this.#clear();
        this.$.isBroken = true;
        this.versionId = this.$['^getShownImage'](imgPath)?.cdnId;
        this.$['^shownId'] = imgPath;
      }
    };
    this.#loading.push(picture);
    picture.src = src;
  }

  /**
   * @param {string} imgPath
   * @param {string} src
   * @param {HTMLImageElement} picture
   */
  #show(imgPath, src, picture) {
    let image = this.$['^getShownImage'](imgPath);
    let isSameImage = imgPath === this.#imgPath;
    if (!image || isSameImage && picture.naturalWidth <= this.#picture.naturalWidth) {
      return;
    }
    this.#src = src;
    this.#picture = picture;
    this.ref.picture.replaceChildren(picture);
    if (isSameImage) {
      this.#planDetails();
      return;
    }
    this.#imgPath = imgPath;
    this.versionId = image.cdnId;
    this.$.isBroken = false;
    let size = getFullSize(image, picture);
    // The view stays while a zoomed object turns
    if (!this.#stage.size || !isSameSize(size, this.#stage.size)) {
      this.#stage.open(size);
    }
    this.#stage.update();
    this.$['^shownId'] = imgPath;
    if (this.$['^isPlaying']) {
      this.#loadNeighbours(NEXT_STEPS_PLAYING);
    }
  }

  #planDetails() {
    window.clearTimeout(this.#detailsTimeout);
    this.#detailsTimeout = window.setTimeout(() => {
      if (this.#picture && !this.$['^isPlaying'] && this.#imgPath === this.$['^openedId']) {
        this.#loadDetails();
        this.#loadNeighbours(NEXT_STEPS);
      }
    }, DETAILS_DELAY);
  }

  #loadDetails() {
    let { size, view } = this.#stage;
    let width = size.width * Math.min(view.scale, getActualScale());
    if (width * window.devicePixelRatio <= this.#picture.naturalWidth + 1) {
      return;
    }
    let src = [width, Infinity]
      .map((size) => this.$['^getPreview'](this.#imgPath, size))
      .find((url) => url !== this.#src);
    if (src) {
      this.#load(this.#imgPath, src);
    }
  }

  /** @param {number[]} steps */
  #loadNeighbours(steps) {
    /** @type {string[]} */
    let imgPaths = this.$['^imgPaths'];
    let index = imgPaths.indexOf(this.#imgPath);
    let urls = steps.map((step) => imgPaths.at((index + step) % imgPaths.length))
      .filter(Boolean)
      .map((imgPath) => this.$['^getPreview'](imgPath, PREVIEW_SIZE));
    this.#neighbours = new Map(urls.map((url) => {
      let picture = this.#neighbours.get(url);
      if (!picture) {
        picture = new Image();
        picture.src = url;
      }
      return [url, picture];
    }));
  }

  #clear() {
    this.#imgPath = '';
    this.#picture = null;
    this.#stage.close();
    this.ref.picture.replaceChildren();
    PLACE.forEach((name) => this.style.removeProperty(name));
    this.$['^zoom'] = '';
    this.$['^visiblePart'] = null;
  }

  renderCallback() {
    this.#stage = new StageView(this, {
      onChange: this.#showView,
    });

    this.sub('^openedId', (/** @type {string} */ openedId) => {
      let imgPath = isVideoId(this.$['^libraryId']) ? '' : openedId;
      window.clearTimeout(this.#detailsTimeout);
      if (imgPath && imgPath !== this.#imgPath) {
        this.#open(imgPath);
        return;
      }
      this.#cancel(this.#loading.splice(0));
      if (!imgPath) {
        this.#clear();
        this.#neighbours.clear();
        this.$.isBroken = false;
      }
      this.$['^shownId'] = imgPath;
    });

    this.sub('^images', () => {
      let imgPath = this.$['^openedId'];
      if (imgPath && !isVideoId(this.$['^libraryId']) && this.$['^getPreview'](imgPath, PREVIEW_SIZE) !== this.#previewSrc) {
        this.#imgPath = '';
        this.#cancel(this.#loading.splice(0));
        this.#open(imgPath);
      }
    }, false);

    this.sub('^isEditorShown', this.#showView, false);

    this.sub('^isPlaying', (isPlaying) => {
      if (!isPlaying) {
        this.#planDetails();
      }
    });
  }

  destroyCallback() {
    this.#stage.destroy();
    window.clearTimeout(this.#detailsTimeout);
  }
}

ImageViewer.rootStyles = styles;
ImageViewer.template = html`
<div picture ref="picture"></div>
<div broken ${{'@hidden': '!isBroken'}}>${icon('broken_image')}</div>
<cit-version-compare></cit-version-compare>
`;

ImageViewer.reg('cit-image-viewer');
