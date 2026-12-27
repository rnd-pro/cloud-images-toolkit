import { loadSource } from './loadPicture.js';

/** Pictures of watermarks, each one is loaded once */
export class MarkPictures {

  /** @type {(cdnId: string) => import('./loadPicture.js').EditSource} */
  #getSource;

  /** @type {Map<string, Promise<HTMLImageElement>>} */
  #pictures = new Map();

  #loading = new AbortController();

  /** @param {(cdnId: string) => import('./loadPicture.js').EditSource} getSource - can throw an error with the reason */
  constructor(getSource) {
    this.#getSource = getSource;
  }

  /** It is aborted when the pictures are not needed any more */
  get signal() {
    return this.#loading.signal;
  }

  /** @param {string} cdnId */
  async #load(cdnId) {
    try {
      return await loadSource(this.#getSource(cdnId), this.signal);
    } catch (error) {
      throw new Error(`The image of the watermark is not loaded: ${error.message}`);
    }
  }

  /**
   * @param {ImageMark | null} mark
   * @returns {Promise<HTMLImageElement | null>} nothing for a text
   */
  async get(mark) {
    let { cdnId } = mark || {};
    if (!cdnId) {
      return null;
    }
    let pictures = this.#pictures;
    if (!pictures.has(cdnId)) {
      let picture = this.#load(cdnId);
      pictures.set(cdnId, picture);
      // The next time it is loaded again
      picture.catch(() => pictures.delete(cdnId));
    }
    return pictures.get(cdnId);
  }

  clear() {
    this.#loading.abort();
    this.#loading = new AbortController();
    this.#pictures.forEach((loaded) => {
      loaded.then(({ src }) => URL.revokeObjectURL(src), () => {});
    });
    this.#pictures = new Map();
  }
}

export default MarkPictures;
