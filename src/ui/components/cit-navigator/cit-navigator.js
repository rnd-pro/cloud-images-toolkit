import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';

/** Preview with the visible part of the opened image, dragging it moves the image */
export class Navigator extends Symbiote {

  /** @type {ResizeObserver} */
  #resizeObserver;

  init$ = {
    /** @type {string[]} */
    content: [],
    size: PREVIEW_SIZE,
  };

  #updateFrame = () => {
    /** @type {import('../../imageView.js').ImagePart} */
    let part = this.$['^visiblePart'];
    if (!part) {
      return;
    }
    let { offsetLeft, offsetTop, offsetWidth, offsetHeight } = this.querySelector('img');
    Object.assign(this.ref.frame.style, {
      left: `${offsetLeft + part.left * offsetWidth}px`,
      top: `${offsetTop + part.top * offsetHeight}px`,
      width: `${part.width * offsetWidth}px`,
      height: `${part.height * offsetHeight}px`,
    });
  };

  /** @param {PointerEvent} e */
  #getPoint({ clientX, clientY }) {
    let { left, top, width, height } = this.querySelector('img').getBoundingClientRect();
    return {
      x: (clientX - left) / width,
      y: (clientY - top) / height,
    };
  }

  #initDrag() {
    let shiftX = 0;
    let shiftY = 0;

    /** @param {PointerEvent} e */
    let move = (e) => {
      let { x, y } = this.#getPoint(e);
      this.$['^onViewMove'](x + shiftX, y + shiftY);
    };

    this.onpointerdown = (e) => {
      /** @type {import('../../imageView.js').ImagePart} */
      let part = this.$['^visiblePart'];
      if (!part) {
        return;
      }
      this.setPointerCapture(e.pointerId);
      let { x, y } = this.#getPoint(e);
      let isInFrame = e.target === this.ref.frame;
      shiftX = isInFrame ? part.left + part.width / 2 - x : 0;
      shiftY = isInFrame ? part.top + part.height / 2 - y : 0;
      move(e);
    };

    this.onpointermove = (e) => {
      if (this.hasPointerCapture(e.pointerId) && this.$['^visiblePart']) {
        move(e);
      }
    };
  }

  renderCallback() {
    this.#initDrag();
    this.sub('^visiblePart', this.#updateFrame);
    this.addEventListener('load', this.#updateFrame, true);
    this.#resizeObserver = new ResizeObserver(this.#updateFrame);
    this.#resizeObserver.observe(this);
  }

  destroyCallback() {
    this.#resizeObserver.disconnect();
  }
}

Navigator.rootStyles = css`
cit-navigator {
  display: block;
  position: relative;
  overflow: hidden;
  touch-action: none;
  user-select: none;

  &[hidden] {
    display: none;
  }

  cit-preview {
    height: 100%;
  }

  [frame] {
    position: absolute;
    min-width: 6px;
    min-height: 6px;
    outline: 2px solid var(--color-accent);
    outline-offset: -2px;
    box-shadow: 0 0 0 400px rgba(0, 0, 0, .5);
    cursor: grab;

    &:active {
      cursor: grabbing;
    }

    &[hidden] {
      display: none;
    }
  }
}
`;

Navigator.template = html`
<cit-preview ${{'$.size': 'size', '$.content': 'content'}}></cit-preview>
<div frame ref="frame" ${{'@hidden': '!^visiblePart'}}></div>
`;

Navigator.reg('cit-navigator');
