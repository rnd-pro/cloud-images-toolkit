import { LightRenderer, getReach } from './LightRenderer.js';
import { cutPicture } from './renderLight.js';

/** Longer side of the whole picture in the editor, a larger one is made smaller */
const WHOLE_SIDE = 2560;

/** The graphics card of any computer can draw it at once */
const PART_SIDE = 4096;

/** The details are drawn when the view does not move any more */
const DETAILS_DELAY = 150;

/** @type {ImageLight} */
const LARGEST_REACH = {
  blur: 100,
  sharpness: 100,
};

/** @typedef {import('./renderLight.js').Area} Area */

/**
 * A picture with light and color in the editor. Over the whole picture there is its visible part with the pixels
 * of the screen: a large picture has all details in it, and a canvas that the browser makes smaller has rough edges
 */
export class LightPreview {

  /** @type {HTMLElement} */
  #host;

  #renderers = {
    /** @type {LightRenderer | null} */
    whole: null,
    /** @type {LightRenderer | null} */
    part: null,
  };

  #densities = {
    whole: 1,
    part: 1,
  };

  /** @type {Record<string, Area>} */
  #areas = {};

  /** CSS pixels for a pixel of the picture */
  #scale = 1;

  /** @type {HTMLImageElement | null} */
  #picture = null;

  /** @type {ImageLight} */
  #light;

  /** @type {number} */
  #timeout;

  /** @param {HTMLElement} host - has the place and the size of the whole picture */
  constructor(host) {
    this.#host = host;
  }

  get #size() {
    return {
      width: this.#picture.naturalWidth,
      height: this.#picture.naturalHeight,
    };
  }

  get #side() {
    return Math.max(this.#size.width, this.#size.height);
  }

  /**
   * @param {'whole' | 'part'} name
   * @param {Area} area
   * @param {number} density - pixels of the canvas for a pixel of the picture
   */
  #open(name, area, density) {
    this.#renderers[name] ??= new LightRenderer();
    this.#densities[name] = density;
    this.#areas[name] = area;
    let renderer = this.#renderers[name];
    renderer.setSource(cutPicture(this.#picture, area, density));
    renderer.render(this.#light, this.#side, density);
    this.place(this.#scale);
  }

  /**
   * The browser rounds sizes, but not transforms, so the pixels stay exact
   * @param {number} scale - CSS pixels for a pixel of the picture
   */
  place(scale) {
    this.#scale = scale;
    Object.entries(this.#renderers).forEach(([name, renderer]) => {
      if (renderer) {
        let { left, top, width, height } = this.#areas[name];
        let { canvas } = renderer;
        canvas.style.transform = `translate(${left * scale}px, ${top * scale}px) scale(${width * scale / canvas.width}, ${height * scale / canvas.height})`;
      }
    });
  }

  /**
   * @param {HTMLImageElement} picture
   * @param {ImageLight} light
   */
  show(picture, light) {
    this.#light = light;
    if (picture !== this.#picture) {
      this.close();
      this.#picture = picture;
      this.#open('whole', {
        left: 0,
        top: 0,
        ...this.#size,
      }, Math.min(1, WHOLE_SIDE / this.#side));
      this.#host.append(this.#renderers.whole.canvas);
      return;
    }
    Object.entries(this.#renderers).forEach(([name, renderer]) => {
      if (renderer?.canvas.isConnected) {
        renderer.render(light, this.#side, this.#densities[name]);
      }
    });
  }

  /**
   * @param {Area} area - visible part of the picture
   * @param {number} scale - screen pixels for a pixel of the picture
   */
  planDetails(area, scale) {
    window.clearTimeout(this.#timeout);
    if (this.#picture) {
      this.#timeout = window.setTimeout(() => this.#showDetails(area, scale), DETAILS_DELAY);
    }
  }

  /**
   * @param {Area} visible
   * @param {number} scale
   */
  #showDetails({ left, top, width, height }, scale) {
    let { whole, part } = this.#renderers;
    if (Math.min(1, scale) === this.#densities.whole || !width || !height) {
      part?.canvas.remove();
      whole.canvas.style.clipPath = '';
      return;
    }
    // The pixels at the edges of the part need their neighbors
    let reach = getReach(LARGEST_REACH, this.#side);
    let area = {
      left: Math.max(0, Math.floor(left) - reach),
      top: Math.max(0, Math.floor(top) - reach),
      width: 0,
      height: 0,
    };
    area.width = Math.min(this.#size.width, Math.ceil(left + width) + reach) - area.left;
    area.height = Math.min(this.#size.height, Math.ceil(top + height) + reach) - area.top;
    let density = Math.min(1, scale, PART_SIDE / Math.max(area.width, area.height));
    let isSame = part?.canvas.isConnected && density === this.#densities.part
      && Object.entries(area).every(([name, value]) => this.#areas.part[name] === value);
    if (!isSame) {
      this.#open('part', area, density);
      this.#host.append(this.#renderers.part.canvas);
      this.#cutLayers(area, reach);
    }
  }

  /**
   * The edges of the part are not exact, and transparent pixels must not be drawn twice
   * @param {Area} area - of the part
   * @param {number} reach
   */
  #cutLayers(area, reach) {
    let { whole, part } = this.#renderers;
    let left = area.left && area.left + reach;
    let top = area.top && area.top + reach;
    let right = area.left + area.width;
    let bottom = area.top + area.height;
    right -= right < this.#size.width ? reach : 0;
    bottom -= bottom < this.#size.height ? reach : 0;

    /** @param {HTMLCanvasElement} canvas */
    let getFrame = ({ width, height }) => `M0 0h${width}v${height}h${-width}z`;
    /**
     * @param {number} density
     * @param {number} x
     * @param {number} y
     */
    let getPart = (density, x, y) => {
      let [from, to] = [[left - x, top - y], [right - x, bottom - y]].map((point) => point.map((value) => value * density));
      return `M${from.join(' ')}H${to[0]}V${to[1]}H${from[0]}z`;
    };
    part.canvas.style.clipPath = `path('${getPart(this.#densities.part, area.left, area.top)}')`;
    whole.canvas.style.clipPath = `path(evenodd, '${getFrame(whole.canvas)}${getPart(this.#densities.whole, 0, 0)}')`;
  }

  close() {
    window.clearTimeout(this.#timeout);
    Object.values(this.#renderers).forEach((renderer) => renderer?.destroy());
    this.#renderers = {
      whole: null,
      part: null,
    };
    this.#picture = null;
    this.#host.replaceChildren();
  }
}

export default LightPreview;
