import { getScene } from '../../../iso/editStory.js';
import { createWaitingPlace } from '../../../iso/spotPlace.js';

/**
 * Map of the scenes in the story editor, and the problems of the story
 * @param {any} ui - `cit-ui`
 */
export function getMapState(ui) {
  return {
    /** The switch of the view bar. A test run shows the scenes and comes back to the map */
    isMapOpen: false,
    isMapShown: false,
    /** The opened scene or the test run is shown instead of the map */
    isSceneShown: false,
    /** @type {StoryProblem[]} */
    storyProblems: [],

    onMapOpen: () => {
      ui.$.isAddingSpot = false;
      ui.$.isMapOpen = true;
    },

    onMapClose: () => {
      ui.$.isMapOpen = false;
    },

    onLinkAdd: (/** @type {string} */ sceneId, /** @type {string} */ targetId) => {
      let { story, widgets } = ui.$;
      let { spots, widget } = getScene(story, sceneId);
      ui.$.onSceneOpen(sceneId);
      ui.$.onSpotAdd({
        label: getScene(story, targetId).name,
        scene: targetId,
        ...createWaitingPlace(spots, widgets[widget].data),
      });
    },

    onProblemOpen: (/** @type {StoryProblem} */ { sceneId, spotId }) => {
      ui.$.onSceneOpen(sceneId);
      if (spotId) {
        ui.$.isMapOpen = false;
        ui.$.spotId = spotId;
      }
    },

    onSceneWidgetChoose: () => {
      let { story, sceneId, onSceneWidgetChange } = ui.$;
      ui.ref.widgetPicker.choose(getScene(story, sceneId).name, (hash) => onSceneWidgetChange(sceneId, hash));
    },
  };
}

export default getMapState;
