import { fitRatio } from './copiedEdits.js';
import { hasLight } from './imageEdits.js';
import { LightRenderer } from './LightRenderer.js';
import { loadSource } from './loadPicture.js';
import { drawResult, getMimeType } from './renderEdits.js';
import { cutPicture } from './renderLight.js';

/** Longer side of the pictures, enough for a large tile */
const SIDE = 800;

/** More pictures than tiles on a screen, but not all of a large folder */
const SOURCES_LIMIT = 48;

const LOADING_LIMIT = 3;

/** It is shown as a broken picture. The reason is told when the image is saved */
const BROKEN_URL = 'data:,';

/** @typedef {import('./loadPicture.js').EditSource & { edits: import('./imageEdits.js').FullEdits }} EditedSource */

/** Results of edits in small pictures. They are made only when a tile asks for them */
export class SmallResults {

  /** @type {import('./MarkPictures.js').MarkPictures} */
  #marks;

  /** @type {() => void} */
  #onReady;

  #loading = new AbortController();

  /**
   * Small originals, the last used ones are at the end
   * @type {Map<string, { canvas: HTMLCanvasElement, size: import('./imageView.js').Size }>}
   */
  #sources = new Map();

  /** @type {Map<string, { edits: EditedSource['edits'], url: string }>} */
  #results = new Map();

  /** @type {Map<string, EditedSource>} */
  #waiting = new Map();

  /** @type {Map<string, EditedSource>} */
  #running = new Map();

  /** @type {LightRenderer | null} */
  #light = null;

  /**
   * @param {import('./MarkPictures.js').MarkPictures} marks
   * @param {() => void} onReady - one more result can be shown
   */
  constructor(marks, onReady) {
    this.#marks = marks;
    this.#onReady = onReady;
  }

  /**
   * @param {EditedSource} image
   * @returns {string} URL. The previous result, or nothing, until the new one is ready
   */
  get(image) {
    let { imgPath, edits } = image;
    let result = this.#results.get(imgPath);
    if (result?.edits !== edits && this.#running.get(imgPath)?.edits !== edits) {
      this.#waiting.delete(imgPath);
      this.#waiting.set(imgPath, image);
      this.#runNext();
    }
    return result?.url || '';
  }

  async #runNext() {
    // The tiles that are visible now have asked at the end
    let image = [...this.#waiting.values()].findLast(({ imgPath }) => !this.#running.has(imgPath));
    if (!image || this.#running.size === LOADING_LIMIT) {
      return;
    }
    let { imgPath, edits } = image;
    let { signal } = this.#loading;
    this.#waiting.delete(imgPath);
    this.#running.set(imgPath, image);
    let url = await this.#render(image).catch(() => BROKEN_URL);
    if (signal.aborted) {
      URL.revokeObjectURL(url);
      return;
    }
    this.#running.delete(imgPath);
    URL.revokeObjectURL(this.#results.get(imgPath)?.url);
    this.#results.set(imgPath, {
      edits,
      url,
    });
    this.#onReady();
    this.#runNext();
  }

  /** @param {EditedSource} image */
  async #getSource(image) {
    let source = this.#sources.get(image.imgPath);
    if (!source) {
      let picture = await loadSource(image, this.#loading.signal);
      let size = {
        width: picture.naturalWidth,
        height: picture.naturalHeight,
      };
      source = {
        canvas: cutPicture(picture, {
          left: 0,
          top: 0,
          ...size,
        }, Math.min(1, SIDE / Math.max(size.width, size.height))),
        size,
      };
      URL.revokeObjectURL(picture.src);
    }
    this.#sources.delete(image.imgPath);
    this.#sources.set(image.imgPath, source);
    if (this.#sources.size > SOURCES_LIMIT) {
      this.#sources.delete(this.#sources.keys().next().value);
    }
    return source;
  }

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {ImageLight} light
   * @param {import('./imageView.js').Size} size - of the original
   */
  #changeLight(canvas, light, { width, height }) {
    this.#light ??= new LightRenderer();
    this.#light.setSource(canvas);
    this.#light.render(light, Math.max(width, height), canvas.width / width);
    return this.#light.canvas;
  }

  /** @param {EditedSource} image */
  async #render(image) {
    let markPicture = await this.#marks.get(image.edits.mark);
    let { canvas, size } = await this.#getSource(image);
    let edits = fitRatio(image.edits, size);
    let picture = hasLight(edits) ? this.#changeLight(canvas, edits.light, size) : canvas;
    let result = drawResult(picture, edits, getMimeType(image.imgPath), markPicture);
    /** @type {Blob} */
    let blob = await new Promise((resolve) => result.toBlob(resolve, 'image/webp'));
    return URL.createObjectURL(blob);
  }

  destroy() {
    this.#loading.abort();
    this.#light?.destroy();
    this.#results.forEach(({ url }) => URL.revokeObjectURL(url));
  }
}

export default SmallResults;
