import Symbiote, { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import {
  getActualScale,
  getFitScale,
  getFullSize,
  getNextScale,
  getVisiblePart,
  getWholeScale,
  getZoom,
  isSameSize,
  placeView,
  zoomView,
} from '../../imageView.js';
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

/** A mouse wheel gives much larger values than a pinch */
const MAX_WHEEL_ZOOM = 25;
const WHEEL_LINE = 16;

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

  /** @type {import('../../imageView.js').Size} */
  #size = null;

  /** @type {import('../../imageView.js').ImageView} */
  #view = null;

  /** The scale follows the size of the window until it is changed by hand */
  #getAutoScale = getWholeScale;

  /** @type {ResizeObserver} */
  #resizeObserver;

  init$ = {
    isBroken: false,
  };

  get #stage() {
    return {
      width: this.clientWidth,
      height: this.clientHeight,
    };
  }

  get #center() {
    return {
      x: this.clientWidth / 2,
      y: this.clientHeight / 2,
    };
  }

  /** @param {{ clientX: number, clientY: number }} e */
  #getPoint({ clientX, clientY }) {
    let { left, top } = this.getBoundingClientRect();
    return {
      x: clientX - left,
      y: clientY - top,
    };
  }

  /** @param {import('../../imageView.js').ImageView} view */
  #setView(view) {
    this.#view = placeView(view, this.#size, this.#stage);
    let { scale, x, y } = this.#view;
    [x, y, this.#size.width * scale, this.#size.height * scale].forEach((value, index) => {
      this.style.setProperty(PLACE[index], `${value}px`);
    });
    let visiblePart = getVisiblePart(this.#view, this.#size, this.#stage);
    this.toggleAttribute('movable', Boolean(visiblePart));
    this.$['^visiblePart'] = visiblePart;
    this.$['^zoom'] = `${Math.round(getZoom(this.#view) * 100)}%`;
    this.#planDetails();
  }

  #updateView = () => {
    if (!this.#size || !this.clientWidth) {
      return;
    }
    this.#setView(this.#getAutoScale ? {
      scale: this.#getAutoScale(this.#size, this.#stage),
      x: 0,
      y: 0,
    } : this.#view);
  };

  /**
   * @param {number} scale
   * @param {{ x: number, y: number }} [point]
   */
  #zoomTo(scale, point = this.#center) {
    if (this.#size) {
      let isWhole = scale <= getWholeScale(this.#size, this.#stage);
      this.#getAutoScale = isWhole ? getWholeScale : null;
      this.#setView(zoomView(this.#view, scale, point, this.#size, this.#stage));
    }
  }

  /** @param {number} direction - 1 for a larger scale, -1 for a smaller one */
  zoomBy(direction) {
    if (this.#view) {
      this.#zoomTo(getNextScale(this.#view, direction));
    }
  }

  zoomToFit() {
    this.#getAutoScale = getFitScale;
    this.#updateView();
  }

  zoomToActualSize() {
    this.#zoomTo(getActualScale());
  }

  /**
   * @param {number} x - point of the image for the middle of the stage, from 0 to 1
   * @param {number} y
   */
  moveTo(x, y) {
    let { scale } = this.#view;
    this.#setView({
      scale,
      x: this.#center.x - x * this.#size.width * scale,
      y: this.#center.y - y * this.#size.height * scale,
    });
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
    let image = this.$['^images'][imgPath];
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
    this.$.isBroken = false;
    let size = getFullSize(image, picture);
    // The view stays while a zoomed object turns
    if (!this.#size || !isSameSize(size, this.#size)) {
      this.#size = size;
      this.#getAutoScale = getWholeScale;
    }
    this.#updateView();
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
    let width = this.#size.width * Math.min(this.#view.scale, getActualScale());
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
    this.#size = null;
    this.#view = null;
    this.ref.picture.replaceChildren();
    PLACE.forEach((name) => this.style.removeProperty(name));
    this.removeAttribute('movable');
    this.$['^zoom'] = '';
    this.$['^visiblePart'] = null;
  }

  #initWheel() {
    this.addEventListener('wheel', (e) => {
      // Otherwise the browser zooms the page or goes back in its history
      e.preventDefault();
      if (!this.#size) {
        return;
      }
      let unit = e.deltaMode ? WHEEL_LINE : 1;
      if (e.ctrlKey || e.metaKey) {
        let delta = Math.max(-MAX_WHEEL_ZOOM, Math.min(MAX_WHEEL_ZOOM, e.deltaY * unit));
        this.#zoomTo(this.#view.scale * Math.exp(-delta / 100), this.#getPoint(e));
      } else {
        this.#move(-e.deltaX * unit, -e.deltaY * unit);
      }
    }, {
      passive: false,
    });

    // A pinch in Safari
    let startScale = 1;
    this.addEventListener('gesturestart', (e) => {
      e.preventDefault();
      startScale = this.#view?.scale ?? getActualScale();
    });
    this.addEventListener('gesturechange', (/** @type {any} */ e) => {
      e.preventDefault();
      this.#zoomTo(startScale * e.scale, this.#getPoint(e));
    });
  }

  /**
   * @param {number} x
   * @param {number} y
   */
  #move(x, y) {
    if (this.hasAttribute('movable')) {
      this.#setView({
        scale: this.#view.scale,
        x: this.#view.x + x,
        y: this.#view.y + y,
      });
    }
  }

  #initDrag() {
    let last = {
      x: 0,
      y: 0,
    };
    this.onpointerdown = (e) => {
      if (this.hasAttribute('movable')) {
        this.setPointerCapture(e.pointerId);
        last = this.#getPoint(e);
      }
    };
    this.onpointermove = (e) => {
      if (this.hasPointerCapture(e.pointerId)) {
        let point = this.#getPoint(e);
        this.#move(point.x - last.x, point.y - last.y);
        last = point;
      }
    };
  }

  renderCallback() {
    this.#initWheel();
    this.#initDrag();

    this.sub('^openedId', (imgPath) => {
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
      if (imgPath && this.$['^getPreview'](imgPath, PREVIEW_SIZE) !== this.#previewSrc) {
        this.#imgPath = '';
        this.#open(imgPath);
      }
    }, false);

    this.sub('^isPlaying', (isPlaying) => {
      if (!isPlaying) {
        this.#planDetails();
      }
    });

    this.#resizeObserver = new ResizeObserver(this.#updateView);
    this.#resizeObserver.observe(this);
  }

  destroyCallback() {
    this.#resizeObserver.disconnect();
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
