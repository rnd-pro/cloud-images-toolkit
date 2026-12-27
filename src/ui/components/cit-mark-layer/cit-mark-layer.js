import Symbiote, { html } from '@symbiotejs/symbiote';
import { hasMark } from '../../imageEdits.js';
import { getMarkBox, getMarkGuides, moveMark, resizeMark } from '../../imageMark.js';
import { drawMark, getMarkRatio } from '../../renderMark.js';
import { styles } from './css.js';

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** How near the mark snaps, in CSS pixels */
const REACH = 8;

/**
 * Place of the result in the editor
 * @typedef {Object} ResultPlace
 * @property {number} x
 * @property {number} y
 * @property {number} scale - CSS pixels for a pixel of the result
 * @property {import('../../imageView.js').Size} size
 */

/** The watermark over the edited image. With its tool the mark can be moved and resized */
export class MarkLayer extends Symbiote {

  /** @type {ResultPlace | null} */
  #place = null;

  /** @type {{ id: string, x: number, y: number, mark: ImageMark, corner: import('../../imageEdits.js').Point | null } | null} */
  #drag = null;

  #dragCount = 0;

  /** @returns {ImageMark | null} */
  get #mark() {
    let edits = this.$['^imageEdits'];
    let isReady = edits && hasMark(edits) && (!edits.mark.cdnId || this.$['^markPicture']);
    return isReady ? edits.mark : null;
  }

  get #ratio() {
    return getMarkRatio(this.#mark, this.$['^markPicture']);
  }

  /** @param {ResultPlace | null} place - nothing is shown without it */
  show(place) {
    this.#place = place && {
      ...place,
      // The saved file has whole pixels
      size: {
        width: Math.round(place.size.width),
        height: Math.round(place.size.height),
      },
    };
    this.#update();
  }

  #draw() {
    let { canvas } = this.ref;
    let { x, y, scale, size } = this.#place;
    let density = window.devicePixelRatio;
    canvas.width = Math.round(this.clientWidth * density);
    canvas.height = Math.round(this.clientHeight * density);
    canvas.style.width = `${canvas.width / density}px`;
    let ctx = canvas.getContext('2d');
    ctx.setTransform(scale * density, 0, 0, scale * density, x * density, y * density);
    drawMark(ctx, size, this.#mark, this.$['^markPicture']);
  }

  #showBox() {
    let { x, y, scale, size } = this.#place;
    let { left, top, width, height } = getMarkBox(this.#mark, this.#ratio, size);
    Object.assign(this.ref.box.style, {
      left: `${x + left * scale}px`,
      top: `${y + top * scale}px`,
      width: `${width * scale}px`,
      height: `${height * scale}px`,
    });
    let guides = this.#drag ? getMarkGuides(this.#mark, size) : {
      x: null,
      y: null,
    };
    this.querySelectorAll('[guide]').forEach((/** @type {HTMLElement} */ el) => {
      let guide = guides[el.getAttribute('guide')];
      el.hidden = guide === null;
      el.style.setProperty('--guide', `${guide * scale}px`);
    });
  }

  #update = () => {
    let mark = this.#place && this.#mark;
    this.hidden = !mark;
    this.toggleAttribute('movable', Boolean(mark) && !mark.isRepeated && this.$['^editTool'] === 'mark' && !this.$['^isComparing']);
    if (mark) {
      this.#draw();
      this.#showBox();
    }
  };

  renderCallback() {
    let { box } = this.ref;
    box.onpointerdown = (e) => {
      // The editor under it moves the picture
      e.stopPropagation();
      if (e.button) {
        return;
      }
      let [x, y] = (e.target.getAttribute('corner') || '').split(' ').map(Number);
      this.#drag = {
        id: `mark-${++this.#dragCount}`,
        x: e.clientX,
        y: e.clientY,
        mark: this.#mark,
        corner: y === undefined ? null : {
          x,
          y,
        },
      };
      box.setPointerCapture(e.pointerId);
      this.#showBox();
    };
    box.onpointermove = (e) => {
      if (!this.#drag || !this.#mark) {
        return;
      }
      let { id, mark, corner } = this.#drag;
      let { scale, size } = this.#place;
      let shift = {
        x: (e.clientX - this.#drag.x) / scale,
        y: (e.clientY - this.#drag.y) / scale,
      };
      this.$['^onEditsChange']({
        ...this.$['^imageEdits'],
        mark: corner ? resizeMark(mark, this.#ratio, size, corner, shift) : moveMark(mark, this.#ratio, size, shift, REACH / scale),
      }, id, true);
    };
    box.onlostpointercapture = () => {
      this.#drag = null;
      this.#update();
    };
    ['^markPicture', '^editTool', '^isComparing'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
  }
}

MarkLayer.rootStyles = styles;

MarkLayer.template = html`
<canvas ref="canvas"></canvas>
<i guide="x"></i>
<i guide="y"></i>
<div box ref="box">${CORNERS.map((corner) => `<i corner="${corner.join(' ')}"></i>`).join('')}</div>
`;

MarkLayer.reg('cit-mark-layer');
