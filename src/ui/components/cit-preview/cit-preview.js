import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

/** A folder can have hundreds of pictures, these are enough to turn an object */
const MAX_FRAMES = 24;

/** The pointer that only crosses a preview does not load all its pictures */
const FRAMES_DELAY = 150;

/** For large previews, so one file is used in all of them */
export const PREVIEW_SIZE = 300;

/** One picture. If there are several, it turns while the pointer moves over it */
export class CitPreview extends Symbiote {

  #src = '';

  /** @type {HTMLImageElement[]} */
  #frames = [];

  /** @type {number} */
  #framesTimeout;

  init$ = {
    /** @type {string[]} */
    content: [],
    size: 0,
    frameSrc: '',
    isBroken: false,

    onLoad: () => {
      this.$.isBroken = false;
    },

    onError: () => {
      this.$.isBroken = Boolean(this.#src);
    },
  };

  /** @param {string} imgPath */
  #getSrc(imgPath) {
    return this.$['^getPreview'](imgPath, this.$.size);
  }

  #update = () => {
    let { content, size } = this.$;
    let src = content.length && size ? this.#getSrc(content[0]) : '';
    if (src !== this.#src) {
      this.#src = src;
      this.$.frameSrc = src;
    }
  };

  #loadFrames() {
    // A click can open the folder before the delay is over
    if (!this.isConnected) {
      return;
    }
    let { content } = this.$;
    let count = Math.min(content.length, MAX_FRAMES);
    this.#frames = Array.from({
      length: count,
    }, (_, index) => {
      let image = new Image();
      image.src = this.#getSrc(content[Math.floor(index * content.length / count)]);
      return image;
    });
  }

  renderCallback() {
    this.sub('content', this.#update);
    this.sub('size', this.#update);

    this.onpointerenter = () => {
      if (this.$.content.length > 1) {
        this.#framesTimeout = window.setTimeout(() => this.#loadFrames(), FRAMES_DELAY);
      }
    };

    this.onpointermove = (e) => {
      let { left, width } = this.getBoundingClientRect();
      let frame = this.#frames[Math.floor((e.clientX - left) / width * this.#frames.length)];
      if (frame?.naturalWidth) {
        this.$.frameSrc = frame.src;
      }
    };

    this.onpointerleave = () => {
      window.clearTimeout(this.#framesTimeout);
      this.#frames = [];
      this.$.frameSrc = this.#src;
    };
  }

  destroyCallback() {
    window.clearTimeout(this.#framesTimeout);
  }
}

CitPreview.rootStyles = css`
cit-preview {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  position: relative;

  &[hidden] {
    display: none;
  }

  img {
    display: block;
    min-width: 0;
    min-height: 0;
    max-width: 100%;
    max-height: 100%;
    background: var(--ground);
    border-radius: 2px;

    &[broken],
    &[src=''] {
      visibility: hidden;
    }

    &:not([broken]) + span {
      display: none;
    }
  }

  > span {
    position: absolute;
    color: var(--color-quiet);
  }
}
`;

CitPreview.template = html`
<img decoding="async" draggable="false" ${{src: 'frameSrc', onload: 'onLoad', onerror: 'onError', '@broken': 'isBroken'}}>
${icon('broken_image')}
`;

CitPreview.reg('cit-preview');
