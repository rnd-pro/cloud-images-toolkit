import Symbiote, { html } from '@symbiotejs/symbiote';
import { canMoveFrame, getFrame, getOuterSize, getResultArea, getTurnedSize, moveFrame, resizeFrame, rotatePoint } from '../../imageEdits.js';
import { getZoomText } from '../../imageView.js';
import { StageView } from '../../StageView.js';
import { styles } from './css.js';

/** @typedef {import('../../imageEdits.js').FullEdits} FullEdits */

/** Sides and corners of the frame, the corners are over the sides */
const HANDLES = [[0, -1], [1, 0], [0, 1], [-1, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]];

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/**
 * The original with the changes that are not saved yet. With the crop tool the whole picture is seen,
 * without it only the result
 */
export class ImageEditor extends Symbiote {

  /** @type {StageView} */
  #stage;

  /** @type {HTMLImageElement | null} */
  #picture = null;

  #isCropping = false;

  /**
   * @type {{ id: string, x: number, y: number, edits: FullEdits, handle: { x: number, y: number } | null } | null}
   */
  #drag = null;

  #dragCount = 0;

  /** @returns {FullEdits} */
  get #edits() {
    return this.$['^imageEdits'];
  }

  get #source() {
    return {
      width: this.#picture.naturalWidth,
      height: this.#picture.naturalHeight,
    };
  }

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

  #showView = () => {
    let { view, size } = this.#stage;
    if (!view || !this.#picture) {
      return;
    }
    let { scale } = view;
    let area = getResultArea(this.#edits, this.#source);
    let turned = getTurnedSize(this.#edits, this.#source);
    let center = this.#isCropping ? {
      x: view.x + size.width * scale / 2,
      y: view.y + size.height * scale / 2,
    } : {
      x: view.x + (turned.width / 2 - area.left) * scale,
      y: view.y + (turned.height / 2 - area.top) * scale,
    };
    this.#showPicture(center, scale);
    this.ref.picture.style.clipPath = this.#isCropping
      ? ''
      : `path('M${view.x} ${view.y}h${size.width * scale}v${size.height * scale}h${-size.width * scale}z')`;
    if (this.#isCropping) {
      this.#showFrame(center, scale);
    }
    this.$['^zoom'] = getZoomText(view);
  };

  /**
   * @param {{ x: number, y: number }} center - of the picture in the stage
   * @param {number} scale
   */
  #showPicture(center, scale) {
    let { angle, turns, isMirrored } = this.#edits;
    let width = this.#source.width * scale;
    let height = this.#source.height * scale;
    Object.assign(this.#picture.style, {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${center.x - width / 2}px, ${center.y - height / 2}px) rotate(${angle + turns * 90}deg) scaleX(${isMirrored ? -1 : 1})`,
    });
  }

  /**
   * @param {{ x: number, y: number }} center
   * @param {number} scale
   */
  #showFrame(center, scale) {
    let { x, y, width, height } = getFrame(this.#edits, this.#source);
    let turned = getTurnedSize(this.#edits, this.#source);
    let left = center.x + (x - width / 2) * scale;
    let top = center.y + (y - height / 2) * scale;
    Object.assign(this.ref.frame.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${width * scale}px`,
      height: `${height * scale}px`,
    });
    this.ref.frame.toggleAttribute('whole', !canMoveFrame(this.#edits, this.#source));
    let outline = CORNERS.map(([right, bottom]) => {
      let point = rotatePoint({
        x: right * turned.width / 2 * scale,
        y: bottom * turned.height / 2 * scale,
      }, this.#edits.angle);
      return `${center.x + point.x} ${center.y + point.y}`;
    });
    this.ref.shade.setAttribute('d', `M${outline.join('L')}ZM${left} ${top}h${width * scale}v${height * scale}h${-width * scale}Z`);
  }

  #getSize() {
    if (!this.#isCropping) {
      let { width, height } = getResultArea(this.#edits, this.#source);
      return {
        width,
        height,
      };
    }
    return getOuterSize(getTurnedSize(this.#edits, this.#source), this.#edits.angle);
  }

  /** While the picture turns, its center stays */
  #resize() {
    let { view, size, stage } = this.#stage;
    let nextSize = this.#getSize();
    if (size.width === nextSize.width && size.height === nextSize.height) {
      this.#showView();
      return;
    }
    let x = view ? stage.width / 2 - view.x - size.width * view.scale / 2 : 0;
    let y = view ? stage.height / 2 - view.y - size.height * view.scale / 2 : 0;
    this.#stage.resize(nextSize);
    if (this.hasAttribute('movable')) {
      let { scale } = this.#stage.view;
      this.#stage.moveTo(.5 + x / (nextSize.width * scale), .5 + y / (nextSize.height * scale));
    }
  }

  #update = () => {
    /** @type {HTMLImageElement | null} */
    let picture = this.$['^editPicture'];
    let isCropping = this.$['^editTool'] === 'crop';
    let isShown = Boolean(picture) && !this.$['^versionId'];
    let isChanged = picture !== this.#picture || isCropping !== this.#isCropping;
    this.#picture = picture;
    this.#isCropping = isCropping;
    this.toggleAttribute('cropping', isCropping);
    if (!picture) {
      this.#drag = null;
      this.#stage.close();
      this.ref.picture.replaceChildren();
    } else if (isChanged) {
      this.ref.picture.replaceChildren(picture);
      this.#stage.open(this.#getSize());
    }
    if (isShown !== this.$['^isEditorShown']) {
      this.$['^isEditorShown'] = isShown;
    }
    if (!isShown) {
      return;
    }
    this.$['^visiblePart'] = null;
    if (isChanged) {
      this.#stage.update();
    } else {
      this.#resize();
    }
  };

  /** @param {PointerEvent} e */
  #canDragFrame({ target }) {
    let isHandle = /** @type {Element} */ (target).hasAttribute('handle');
    return isHandle || target === this.ref.frame && !this.ref.frame.hasAttribute('whole');
  }

  #initDrag() {
    this.addEventListener('pointerdown', (e) => {
      if (!this.#canDragFrame(e) || e.button) {
        return;
      }
      let [x, y] = (/** @type {Element} */ (e.target).getAttribute('handle') || '').split(' ').map(Number);
      this.#drag = {
        id: `frame-${++this.#dragCount}`,
        x: e.clientX,
        y: e.clientY,
        edits: this.#edits,
        handle: y === undefined ? null : {
          x,
          y,
        },
      };
      this.setPointerCapture(e.pointerId);
    });
    this.addEventListener('pointermove', (e) => {
      if (!this.#drag) {
        return;
      }
      let { id, edits, handle } = this.#drag;
      let { scale } = this.#stage.view;
      let shift = {
        x: (e.clientX - this.#drag.x) / scale,
        y: (e.clientY - this.#drag.y) / scale,
      };
      let next = handle ? resizeFrame(edits, this.#source, handle, shift) : moveFrame(edits, this.#source, shift);
      this.$['^onEditsChange'](next, id, true);
    });
    this.addEventListener('lostpointercapture', () => {
      this.#drag = null;
    });
  }

  renderCallback() {
    this.#stage = new StageView(this, {
      onChange: this.#showView,
      canMove: (e) => !this.#canDragFrame(e),
    });
    this.#initDrag();
    ['^editPicture', '^imageEdits', '^editTool', '^versionId'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
  }

  destroyCallback() {
    this.#stage.destroy();
  }
}

ImageEditor.rootStyles = styles;

ImageEditor.template = html`
<div picture ref="picture"></div>
<svg><path ref="shade" fill-rule="evenodd"></path></svg>
<div frame ref="frame">${HANDLES.map((side) => `<i handle="${side.join(' ')}"></i>`).join('')}</div>
`;

ImageEditor.reg('cit-image-editor');
