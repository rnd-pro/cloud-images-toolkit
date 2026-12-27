import Symbiote, { html } from '@symbiotejs/symbiote';
import { canMoveFrame, getFrame, getOuterSize, getResultArea, getTurnedSize, hasLight, moveFrame, resizeFrame, rotatePoint } from '../../imageEdits.js';
import { getZoomText } from '../../imageView.js';
import { LightPreview } from '../../LightPreview.js';
import { StageView } from '../../StageView.js';
import '../cit-divider/cit-divider.js';
import '../cit-mark-layer/cit-mark-layer.js';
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

  /** @type {LightPreview} */
  #light;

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
    this.#setPlace({
      x: view.x,
      y: view.y,
      width: size.width * scale,
      height: size.height * scale,
    });
    if (hasLight(this.#edits)) {
      this.#light.planDetails(this.#getVisibleArea(center, scale), scale * window.devicePixelRatio);
    }
    if (this.#isCropping) {
      this.#showFrame(center, scale);
    }
    this.ref.mark.show(this.#isCropping ? null : {
      ...view,
      size,
    });
    this.$['^zoom'] = getZoomText(view);
  };

  /** @param {Record<string, number>} place - pixels for the CSS variables of the result */
  #setPlace(place) {
    Object.entries(place).forEach(([name, value]) => {
      this.style.setProperty(`--${name}`, `${value}px`);
    });
  }

  /**
   * @param {{ x: number, y: number }} center - of the picture in the stage
   * @param {number} scale
   */
  #showPicture(center, scale) {
    this.#light.place(scale);
    let { angle, turns, isMirrored } = this.#edits;
    let width = this.#source.width * scale;
    let height = this.#source.height * scale;
    [this.#picture, this.ref.light].forEach(({ style }) => {
      Object.assign(style, {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${center.x - width / 2}px, ${center.y - height / 2}px) rotate(${angle + turns * 90}deg) scaleX(${isMirrored ? -1 : 1})`,
      });
    });
  }

  /**
   * @param {{ x: number, y: number }} center - of the picture in the stage
   * @param {number} scale
   * @returns {import('../../renderLight.js').Area} the smallest part of the original with everything that is seen
   */
  #getVisibleArea(center, scale) {
    let { view, size, stage } = this.#stage;
    let { width, height } = this.#source;
    let { angle, turns, isMirrored } = this.#edits;
    let xs = [Math.max(0, view.x), Math.min(stage.width, view.x + size.width * scale)];
    let ys = [Math.max(0, view.y), Math.min(stage.height, view.y + size.height * scale)];
    let corners = xs.flatMap((x) => ys.map((y) => {
      let point = rotatePoint({
        x: (x - center.x) / scale,
        y: (y - center.y) / scale,
      }, -angle - turns * 90);
      return {
        x: Math.max(0, Math.min(width, width / 2 + (isMirrored ? -point.x : point.x))),
        y: Math.max(0, Math.min(height, height / 2 + point.y)),
      };
    }));
    let left = Math.min(...corners.map(({ x }) => x));
    let top = Math.min(...corners.map(({ y }) => y));
    return {
      left,
      top,
      width: Math.max(...corners.map(({ x }) => x)) - left,
      height: Math.max(...corners.map(({ y }) => y)) - top,
    };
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

  #updateLight() {
    let isLit = Boolean(this.#picture) && hasLight(this.#edits);
    this.toggleAttribute('lit', isLit);
    if (isLit) {
      this.#light.show(this.#picture, this.#edits.light);
    }
  }

  #updateDivider = () => {
    let isShown = this.$['^isComparing'] && !this.#isCropping;
    if (isShown !== this.hasAttribute('comparing')) {
      this.toggleAttribute('comparing', isShown);
      this.ref.divider.reset();
    }
  };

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
      this.#light.close();
      this.ref.mark.show(null);
      this.ref.original.replaceChildren();
    } else if (isChanged) {
      this.ref.original.replaceChildren(picture);
      this.#stage.open(this.#getSize());
    }
    this.#updateLight();
    this.#updateDivider();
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
    this.#light = new LightPreview(this.ref.light);
    this.ref.divider.area = this;
    this.#initDrag();
    this.sub('^isComparing', this.#updateDivider);
    ['^editPicture', '^imageEdits', '^editTool', '^versionId'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
  }

  destroyCallback() {
    this.#stage.destroy();
    this.#light.close();
  }
}

ImageEditor.rootStyles = styles;

ImageEditor.template = html`
<div picture ref="original"></div>
<div picture result><div ref="light"></div></div>
<svg><path ref="shade" fill-rule="evenodd"></path></svg>
<div frame ref="frame">${HANDLES.map((side) => `<i handle="${side.join(' ')}"></i>`).join('')}</div>
<cit-mark-layer ref="mark"></cit-mark-layer>
<cit-divider before="Original" after="Edited" ref="divider"></cit-divider>
`;

ImageEditor.reg('cit-image-editor');
