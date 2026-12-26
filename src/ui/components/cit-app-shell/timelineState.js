import { getScene } from '../../../iso/editStory.js';
import { getPositions, isSpotVisible, removePosition, toggleVisibility } from '../../../iso/spotTimeline.js';

/**
 * States of the widget in the story editor, and what its hotspots do in them
 * @param {any} ui - `cit-ui`
 */
export function getTimelineState(ui) {
  /** @param {string} spotId */
  let getSpot = (spotId) => getScene(ui.$.story, ui.$.sceneId).spots.find(({ id }) => id === spotId);

  return {
    /**
     * Without it the hotspots do not depend on the state of the widget
     * @type {SpotAxis | null}
     */
    sceneAxis: null,
    /** The current state of the widget */
    sceneValue: 0,
    /**
     * The selected position of the selected hotspot
     * @type {number | null}
     */
    positionValue: null,
    /** Otherwise the hotspots of the scene have a fixed place, because the widget has an old version of IMS */
    canAnchorSpots: true,

    onSceneSeek: (/** @type {number} */ value) => {
      ui.ref.storyEditor.seek(value);
    },

    onSpotOpen: (/** @type {string} */ spotId) => {
      let spot = getSpot(spotId);
      let { sceneAxis, sceneValue } = ui.$;
      ui.$.spotId = spotId;
      if (!isSpotVisible(spot, sceneValue)) {
        ui.$.onSceneSeek(getPositions(spot, sceneAxis)[0].value);
      }
    },

    onSpotToggle: (/** @type {string} */ spotId) => {
      let { sceneAxis, sceneValue } = ui.$;
      ui.$.spotId = spotId;
      ui.$.onSpotChange(toggleVisibility(getSpot(spotId), sceneValue, sceneAxis));
    },

    onPositionOpen: (/** @type {number} */ value) => {
      ui.$.onSceneSeek(value);
      ui.$.positionValue = value;
    },

    /** Position at the current value */
    onPositionRemove: () => {
      let { spotId, sceneAxis, sceneValue } = ui.$;
      let changes = removePosition(getSpot(spotId), sceneValue, sceneAxis);
      if (changes) {
        ui.$.onSpotChange(changes);
        ui.$.positionValue = null;
      } else {
        ui.$.message = 'A hotspot needs at least one position.';
      }
    },

    onStorySelectionRemove: () => {
      if (ui.$.positionValue === null) {
        ui.$.onSpotRemove();
      } else {
        ui.$.onPositionRemove();
      }
    },
  };
}

export default getTimelineState;
