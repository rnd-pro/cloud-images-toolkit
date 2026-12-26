import { COMMON_FILES, createId } from './storyFiles.js';

/** @type {(value: number) => number} */
let roundShare = (value) => Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000;

/**
 * @param {Story} story
 * @param {string} sceneId
 * @param {(scene: StoryScene) => Partial<StoryScene>} getChanges
 * @returns {Story}
 */
function changeScene(story, sceneId, getChanges) {
  return {
    ...story,
    scenes: story.scenes.map((scene) => scene.id === sceneId ? {
      ...scene,
      ...getChanges(scene),
    } : scene),
  };
}

/**
 * @param {Story} story
 * @param {string} sceneId
 * @returns {StoryScene | undefined}
 */
export let getScene = ({ scenes }, sceneId) => scenes.find(({ id }) => id === sceneId);

/**
 * @param {Story} story
 * @param {{ name: string, widget: string }[]} added
 * @returns {Story}
 */
export function addScenes(story, added) {
  let scenes = [...story.scenes];
  for (let { name, widget } of added) {
    let usedIds = [...COMMON_FILES, ...scenes.map(({ id }) => id)];
    scenes.push({
      id: createId(name, usedIds, 'scene'),
      name,
      widget,
      spots: [],
    });
  }
  return {
    ...story,
    scenes,
  };
}

/**
 * @param {Story} story
 * @param {string} sceneId
 * @param {Partial<Pick<StoryScene, 'name' | 'widget'>>} changes
 * @returns {Story}
 */
export let withScene = (story, sceneId, changes) => changeScene(story, sceneId, () => changes);

/**
 * Hotspots that open the scene are removed with it
 * @param {Story} story
 * @param {string} sceneId
 * @returns {Story}
 */
export function removeScene(story, sceneId) {
  return {
    ...story,
    scenes: story.scenes.filter(({ id }) => id !== sceneId).map((scene) => ({
      ...scene,
      spots: scene.spots.filter((spot) => spot.scene !== sceneId),
    })),
  };
}

/**
 * @param {Story} story
 * @param {string} sceneId
 * @param {number} position - the scene is put before the one that has this position now
 * @returns {Story}
 */
export function moveScene(story, sceneId, position) {
  let isMoved = (/** @type {StoryScene} */ { id }) => id === sceneId;
  let place = story.scenes.slice(0, position).filter((scene) => !isMoved(scene)).length;
  return {
    ...story,
    scenes: story.scenes.filter((scene) => !isMoved(scene)).toSpliced(place, 0, ...story.scenes.filter(isMoved)),
  };
}

/**
 * @param {Story} story
 * @param {string} sceneId
 * @param {Omit<StorySpot, 'id'>} spot
 * @returns {{ story: Story, spotId: string }}
 */
export function addSpot(story, sceneId, spot) {
  let usedIds = getScene(story, sceneId).spots.map(({ id }) => id);
  let spotId = createId(spot.scene || spot.label, usedIds, 'spot');
  return {
    story: changeScene(story, sceneId, ({ spots }) => ({
      spots: [
        ...spots,
        {
          id: spotId,
          ...spot,
        },
      ],
    })),
    spotId,
  };
}

/**
 * @param {Story} story
 * @param {string} sceneId
 * @param {string} spotId
 * @param {Partial<StorySpot>} changes - `undefined` removes a field
 * @returns {Story}
 */
export function withSpot(story, sceneId, spotId, changes) {
  return changeScene(story, sceneId, ({ spots }) => ({
    spots: spots.map((spot) => spot.id === spotId ? /** @type {StorySpot} */ (Object.fromEntries(Object.entries({
      ...spot,
      ...changes,
    }).filter(([, value]) => value !== undefined))) : spot),
  }));
}

/**
 * @param {Story} story
 * @param {string} sceneId
 * @param {string} spotId
 * @returns {Story}
 */
export let removeSpot = (story, sceneId, spotId) => changeScene(story, sceneId, ({ spots }) => ({
  spots: spots.filter(({ id }) => id !== spotId),
}));

/**
 * @param {Pick<MouseEvent, 'clientX' | 'clientY'>} point
 * @param {Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>} picture
 * @returns {{ x: number, y: number }} place of a hotspot, always inside the picture
 */
export let getSpotPlace = ({ clientX, clientY }, { x, y, width, height }) => ({
  x: roundShare((clientX - x) / width),
  y: roundShare((clientY - y) / height),
});

/** @param {Story} story */
export let countLinks = ({ scenes }) => scenes.reduce((count, { spots }) => count + spots.filter(({ scene }) => scene).length, 0);

/**
 * @param {Story} story
 * @param {string} sceneId
 * @returns {StoryScene[]} scenes that have hotspots to this one
 */
export let getSceneSources = ({ scenes }, sceneId) => scenes.filter(({ spots }) => spots.some(({ scene }) => scene === sceneId));
