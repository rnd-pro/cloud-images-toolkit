import { getActualScale, getFitScale, getNextScale, getVisiblePart, getWholeScale, placeView, zoomView } from './imageView.js';

/** @typedef {import('./imageView.js').Size} Size */
/** @typedef {import('./imageView.js').ImageView} ImageView */

/** A mouse wheel gives much larger values than a pinch */
const MAX_WHEEL_ZOOM = 25;
const WHEEL_LINE = 16;

/** Zoom and movement of a picture in an element, with the pointer, the wheel and the buttons */
export class StageView {

  /** @type {HTMLElement} */
  #el;

  /** @type {(view: ImageView) => void} */
  #onChange;

  /** @type {Size | null} */
  #size = null;

  /** @type {ImageView | null} */
  #view = null;

  /** The scale follows the size of the window until it is changed by hand */
  #getAutoScale = getWholeScale;

  /** @type {ResizeObserver} */
  #resizeObserver;

  /** The last press has moved the picture */
  isMoved = false;

  /**
   * @param {HTMLElement} el - gets the attribute `movable` when the picture is larger
   * @param {Object} options
   * @param {(view: ImageView) => void} options.onChange
   * @param {(e: PointerEvent) => boolean} [options.canMove]
   */
  constructor(el, { onChange, canMove = () => true }) {
    this.#el = el;
    this.#onChange = onChange;
    this.#initWheel();
    this.#initDrag(canMove);
    this.#resizeObserver = new ResizeObserver(() => this.update());
    this.#resizeObserver.observe(el);
  }

  get size() {
    return this.#size;
  }

  get view() {
    return this.#view;
  }

  get stage() {
    return {
      width: this.#el.clientWidth,
      height: this.#el.clientHeight,
    };
  }

  get #center() {
    let { width, height } = this.stage;
    return {
      x: width / 2,
      y: height / 2,
    };
  }

  /** @param {{ clientX: number, clientY: number }} e */
  getPoint({ clientX, clientY }) {
    let { left, top } = this.#el.getBoundingClientRect();
    return {
      x: clientX - left,
      y: clientY - top,
    };
  }

  /** @param {ImageView} view */
  #setView(view) {
    this.#view = placeView(view, this.#size, this.stage);
    this.#el.toggleAttribute('movable', Boolean(getVisiblePart(this.#view, this.#size, this.stage)));
    this.#onChange(this.#view);
  }

  /**
   * The whole picture is shown
   * @param {Size} size
   */
  open(size) {
    this.#size = size;
    this.#getAutoScale = getWholeScale;
  }

  /**
   * The zoom that is chosen by hand stays
   * @param {Size} size
   */
  resize(size) {
    this.#size = size;
    this.update();
  }

  close() {
    this.#size = null;
    this.#view = null;
    this.#el.removeAttribute('movable');
  }

  update() {
    if (!this.#size || !this.#el.clientWidth) {
      return;
    }
    this.#setView(this.#getAutoScale ? {
      scale: this.#getAutoScale(this.#size, this.stage),
      x: 0,
      y: 0,
    } : this.#view);
  }

  /**
   * @param {number} scale
   * @param {{ x: number, y: number }} [point]
   */
  #zoomTo(scale, point = this.#center) {
    if (this.#view) {
      let isWhole = scale <= getWholeScale(this.#size, this.stage);
      this.#getAutoScale = isWhole ? getWholeScale : null;
      this.#setView(zoomView(this.#view, scale, point, this.#size, this.stage));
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
    this.update();
  }

  zoomToActualSize() {
    this.#zoomTo(getActualScale());
  }

  /**
   * @param {number} x - point of the picture for the middle of the stage, from 0 to 1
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

  /**
   * @param {number} x
   * @param {number} y
   */
  #move(x, y) {
    if (this.#el.hasAttribute('movable')) {
      this.#setView({
        scale: this.#view.scale,
        x: this.#view.x + x,
        y: this.#view.y + y,
      });
    }
  }

  #initWheel() {
    this.#el.addEventListener('wheel', (e) => {
      // Otherwise the browser zooms the page or goes back in its history
      e.preventDefault();
      if (!this.#view) {
        return;
      }
      let unit = e.deltaMode ? WHEEL_LINE : 1;
      if (e.ctrlKey || e.metaKey) {
        let delta = Math.max(-MAX_WHEEL_ZOOM, Math.min(MAX_WHEEL_ZOOM, e.deltaY * unit));
        this.#zoomTo(this.#view.scale * Math.exp(-delta / 100), this.getPoint(e));
      } else {
        this.#move(-e.deltaX * unit, -e.deltaY * unit);
      }
    }, {
      passive: false,
    });

    // A pinch in Safari
    let startScale = 1;
    this.#el.addEventListener('gesturestart', (e) => {
      e.preventDefault();
      startScale = this.#view?.scale ?? getActualScale();
    });
    this.#el.addEventListener('gesturechange', (/** @type {any} */ e) => {
      e.preventDefault();
      this.#zoomTo(startScale * e.scale, this.getPoint(e));
    });
  }

  /** @param {(e: PointerEvent) => boolean} canMove */
  #initDrag(canMove) {
    /** @type {{ x: number, y: number } | null} */
    let last = null;
    this.#el.addEventListener('pointerdown', (e) => {
      this.isMoved = false;
      if (this.#el.hasAttribute('movable') && canMove(e)) {
        this.#el.setPointerCapture(e.pointerId);
        last = this.getPoint(e);
      }
    });
    this.#el.addEventListener('pointermove', (e) => {
      if (last) {
        let point = this.getPoint(e);
        // The view has whole pixels, the rest is left for the next move
        let x = Math.round(point.x - last.x);
        let y = Math.round(point.y - last.y);
        this.#move(x, y);
        this.isMoved ||= Boolean(x || y);
        last.x += x;
        last.y += y;
      }
    });
    this.#el.addEventListener('lostpointercapture', () => {
      last = null;
    });
  }

  destroy() {
    this.#resizeObserver.disconnect();
  }
}

export default StageView;
