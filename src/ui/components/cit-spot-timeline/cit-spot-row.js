import Symbiote, { html } from '@symbiotejs/symbiote';
import { getEdgeValue, getRangeShares, getShareValue, getValueShare } from '../../../iso/spotAxis.js';
import { getPositions, getRanges, isSpotVisible, movePosition, moveRangeEdge } from '../../../iso/spotTimeline.js';

/**
 * @typedef {Object} SpotRowData
 * @property {StorySpot} spot
 * @property {SpotAxis} axis
 * @property {number} value - the current one
 * @property {boolean} isSelected
 * @property {number | null} positionValue - the selected position
 */

/** @type {(share: number) => string} */
let toPercents = (share) => `${share * 100}%`;

/** @param {Element} el */
let getIndex = (el) => [...el.parentElement.children].indexOf(el);

let dragCount = 0;

/** When one hotspot is visible, and its positions */
class SpotRow extends Symbiote {

  /**
   * Gets the place of the pointer on the track from 0 to 1
   * @type {((share: number) => void) | null}
   */
  #drag = null;

  init$ = {
    /** @type {SpotRowData | null} */
    row: null,
    name: '',
    isSelected: false,
    isShown: true,
    eyeIcon: '',
    eyeHint: '',
    bars: [],
    points: [],

    onNameClick: () => {
      this.$['^onSpotOpen'](this.#spot.id);
    },

    onEyeClick: (/** @type {MouseEvent} */ e) => {
      e.stopPropagation();
      this.$['^onSpotToggle'](this.#spot.id);
    },

    onTrackDown: (/** @type {PointerEvent} */ e) => {
      let el = /** @type {HTMLElement} */ (e.target);
      this.$['^spotId'] = this.#spot.id;
      this.ref.track.setPointerCapture(e.pointerId);
      if (el.hasAttribute('point')) {
        this.#startPointDrag(getIndex(el));
      } else if (el.hasAttribute('edge')) {
        this.#startEdgeDrag(getIndex(el.parentElement), getIndex(el) ? 1 : 0);
      } else {
        this.#drag = (share) => this.$['^onSceneSeek'](getShareValue(share, this.#axis));
        this.#drag(this.#getShare(e));
      }
    },

    onTrackMove: (/** @type {PointerEvent} */ e) => {
      this.#drag?.(this.#getShare(e));
    },

    onTrackUp: () => {
      this.#drag = null;
    },
  };

  /** @returns {StorySpot} */
  get #spot() {
    return this.$.row.spot;
  }

  /** @returns {SpotAxis} */
  get #axis() {
    return this.$.row.axis;
  }

  /** @param {PointerEvent} e */
  #getShare({ clientX }) {
    let { left, width } = this.ref.track.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - left) / width));
  }

  /** @param {number} index */
  #startPointDrag(index) {
    let { value } = getPositions(this.#spot, this.#axis)[index];
    let dragId = `drag-${++dragCount}`;
    this.$['^onPositionOpen'](value);
    this.#drag = (share) => {
      let next = getShareValue(share, this.#axis);
      let changes = next !== value && movePosition(this.#spot, value, next, this.#axis);
      if (changes) {
        value = next;
        this.$['^onSpotChange'](changes, dragId);
        this.$['^onPositionOpen'](value);
      }
    };
  }

  /**
   * @param {number} index - of the range
   * @param {0 | 1} side
   */
  #startEdgeDrag(index, side) {
    let getValue = () => getRanges(this.#spot, this.#axis)[index][side];
    let dragId = `drag-${++dragCount}`;
    this.$['^onSceneSeek'](getValue());
    this.#drag = (share) => {
      let oldValue = getValue();
      let changes = moveRangeEdge(this.#spot, index, side, getEdgeValue(share, side, this.#axis), this.#axis);
      if (getRanges({
        ...this.#spot,
        ...changes,
      }, this.#axis)[index][side] !== oldValue) {
        this.$['^onSpotChange'](changes, dragId);
        this.$['^onSceneSeek'](getValue());
      }
    };
  }

  renderCallback() {
    this.sub('row', (/** @type {SpotRowData | null} */ row) => {
      if (!row) {
        return;
      }
      let { spot, axis, value, isSelected, positionValue } = row;
      this.$.name = spot.label;
      this.$.isSelected = isSelected;
      this.$.isShown = isSpotVisible(spot, value);
      this.$.eyeIcon = this.$.isShown ? 'visibility' : 'visibility_off';
      this.$.eyeHint = this.$.isShown ? 'Hide from here on' : 'Show from here on';
      this.$.bars = getRanges(spot, axis).map((range) => {
        let { start, size } = getRangeShares(range, axis);
        return {
          left: toPercents(start),
          width: toPercents(size),
        };
      });
      this.$.points = getPositions(spot, axis).map((position) => ({
        left: toPercents(getValueShare(position.value, axis)),
        isCurrent: isSelected && position.value === positionValue,
      }));
    });
  }
}

SpotRow.template = html`
<div name ${{'@selected': 'isSelected', '@off': '!isShown', onclick: 'onNameClick'}}>
  <span ${{textContent: 'name', '@title': 'name'}}></span>
  <button round ${{'@title': 'eyeHint', onclick: 'onEyeClick'}}><span class="material-symbols-outlined">{{eyeIcon}}</span></button>
</div>
<div track ref="track" ${{'@selected': 'isSelected', onpointerdown: 'onTrackDown', onpointermove: 'onTrackMove', onlostpointercapture: 'onTrackUp'}}>
  <div itemize="bars">
    <template><div bar ${{'style.left': 'left', 'style.width': 'width'}}><i edge></i><i edge></i></div></template>
  </div>
  <div itemize="points">
    <template><b point ${{'style.left': 'left', '@selected': 'isCurrent'}}></b></template>
  </div>
</div>
`;

SpotRow.reg('cit-spot-row');
