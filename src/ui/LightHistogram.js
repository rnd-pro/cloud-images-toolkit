import { NO_CROP, getResultArea } from './imageEdits.js';
import { LightRenderer } from './LightRenderer.js';
import { drawEdits } from './renderEdits.js';

/** A small copy has the same tones */
const COPY_SIDE = 320;

const LEVELS = 256;

/** How many pixels of the result have each level of light */
export class LightHistogram {

  #renderer = new LightRenderer();

  /** @type {HTMLImageElement} */
  #picture;

  #crop = '';
  #density = 1;

  #ctx = document.createElement('canvas').getContext('2d', {
    willReadFrequently: true,
  });

  /**
   * @param {HTMLImageElement} picture
   * @param {import('./imageEdits.js').FullEdits} edits
   */
  #updateCopy(picture, edits) {
    let crop = JSON.stringify(Object.keys(NO_CROP).map((name) => edits[name]));
    if (picture === this.#picture && crop === this.#crop) {
      return;
    }
    this.#picture = picture;
    this.#crop = crop;
    let { width, height } = getResultArea(edits, {
      width: picture.naturalWidth,
      height: picture.naturalHeight,
    });
    this.#density = Math.min(1, COPY_SIDE / Math.max(width, height));
    this.#renderer.setSource(drawEdits(picture, edits, {
      density: this.#density,
    }));
  }

  /**
   * @param {HTMLImageElement} picture
   * @param {import('./imageEdits.js').FullEdits} edits
   * @param {ImageLight} [light] - instead of the light in the edits
   * @returns {number[]}
   */
  count(picture, edits, light = edits.light) {
    this.#updateCopy(picture, edits);
    this.#renderer.render(light, Math.max(picture.naturalWidth, picture.naturalHeight), this.#density);
    let { width, height } = this.#renderer.canvas;
    Object.assign(this.#ctx.canvas, {
      width,
      height,
    });
    this.#ctx.drawImage(this.#renderer.canvas, 0, 0);
    let { data } = this.#ctx.getImageData(0, 0, width, height);
    let histogram = Array(LEVELS).fill(0);
    for (let i = 0; i < data.length; i += 4) {
      histogram[Math.round(data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722)] += data[i + 3] / 255;
    }
    return histogram;
  }

  destroy() {
    this.#renderer.destroy();
  }
}

export default LightHistogram;
