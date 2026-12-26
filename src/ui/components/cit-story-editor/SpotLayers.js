import { ImsHotspots } from 'immersive-media-spots/wgt/hotspots/index.js';
import { getDataUrl } from '../../../iso/getWidgetCode.js';
import { createImsSpots, getPositions, getSpotLines, isSpotVisible } from '../../../iso/spotTimeline.js';
import { SpotPath } from '../cit-spot-path/cit-spot-path.js';

/** Hotspots of the scene over its widget, they are only shown and do not open anything */
export class SpotLayers {

  /**
   * The selected hotspot has its own layer, so only it is drawn while it moves
   * @type {{ others: HTMLElement, path: any, selected: HTMLElement } | null}
   */
  #layers = null;

  /** @type {{ selected?: StorySpot, axis: SpotAxis | null } | null} */
  #shown = null;

  get isShown() {
    return Boolean(this.#layers);
  }

  /** @param {HTMLElement} widget */
  add(widget) {
    this.#layers = {
      others: new ImsHotspots(),
      path: new SpotPath(),
      selected: new ImsHotspots(),
    };
    this.#layers.selected.toggleAttribute('selected', true);
    widget.append(...Object.values(this.#layers));
  }

  remove() {
    Object.values(this.#layers || {}).forEach((layer) => layer.remove());
    this.#layers = null;
  }

  /**
   * @param {HTMLElement} layer
   * @param {StorySpot[]} spots
   * @param {SpotAxis | null} axis
   */
  #setSpots(layer, spots, axis) {
    layer.setAttribute('src-data', getDataUrl({
      imsType: 'hotspots',
      // A click selects a hotspot
      spots: spots.flatMap(({ action, url, emit, targetSrcData, ...spot }) => createImsSpots(/** @type {StorySpot} */ (spot), axis)),
    }));
  }

  /**
   * @param {Object} scene
   * @param {StorySpot[]} scene.others
   * @param {StorySpot} [scene.selected]
   * @param {SpotAxis | null} scene.axis
   * @param {number} scene.value
   */
  update({ others, selected, axis, value }) {
    if (!this.#layers) {
      return;
    }
    this.#shown = {
      selected,
      axis,
    };
    this.#setSpots(this.#layers.others, others, axis);
    this.#setSpots(this.#layers.selected, selected ? [
      {
        ...selected,
        // It can be moved also where it is hidden
        ranges: undefined,
      },
    ] : [], axis);
    this.setValue(value);
  }

  /** @param {number} value - state of the widget */
  setValue(value) {
    if (!this.#layers) {
      return;
    }
    let { selected, axis } = this.#shown;
    let { path } = this.#layers;
    let positions = selected?.positions && axis ? getPositions(selected, axis) : [];
    this.#layers.selected.toggleAttribute('pale', positions.length > 0 && !isSpotVisible(selected, value));
    path.hidden = positions.length < 2;
    if (!path.hidden) {
      path.$.lines = getSpotLines(selected, axis);
      // The hotspot is at the current one
      path.$.points = positions.filter((position) => position.value !== value);
    }
  }

  /**
   * @param {DOMRect} picture
   * @param {DOMRect} widget
   */
  placePath(picture, widget) {
    if (this.#layers && !this.#layers.path.hidden) {
      Object.assign(this.#layers.path.style, {
        left: `${picture.x - widget.x}px`,
        top: `${picture.y - widget.y}px`,
        width: `${picture.width}px`,
        height: `${picture.height}px`,
      });
    }
  }
}

export default SpotLayers;
