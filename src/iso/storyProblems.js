import { getSceneSources } from './editStory.js';
import { getCountText } from './getCountText.js';

/**
 * Scenes by the number of steps that a visitor needs from the first one
 * @param {Story} story
 * @returns {{ columns: StoryScene[][], lost: StoryScene[] }} `lost` are the scenes that the visitor can not come to
 */
export function getSceneColumns({ scenes }) {
  let scenesById = new Map(scenes.map((scene) => [scene.id, scene]));
  let found = new Set(scenes.slice(0, 1));
  let columns = [];
  let column = [...found];
  while (column.length) {
    columns.push(column);
    let targets = column.flatMap(({ spots }) => spots.map(({ scene }) => scenesById.get(scene)));
    column = [...new Set(targets.filter((scene) => scene && !found.has(scene)))];
    column.forEach((scene) => found.add(scene));
  }
  return {
    columns,
    lost: scenes.filter((scene) => !found.has(scene)),
  };
}

/**
 * They do not stop the saving, because a story can be made in any order
 * @param {Story} story
 * @param {Record<string, WidgetFile>} widgets - by their hashes
 * @returns {StoryProblem[]}
 */
export function getStoryProblems(story, widgets) {
  let lost = new Set(getSceneColumns(story).lost);
  return story.scenes.flatMap((scene) => {
    let { id: sceneId, widget, spots } = scene;
    let sources = getSceneSources(story, sceneId);
    /** @type {StoryProblem[]} */
    let problems = [];
    if (!widgets[widget]?.data) {
      let linkCount = sources.flatMap((source) => source.spots).filter((spot) => spot.scene === sceneId).length;
      problems.push({
        sceneId,
        type: 'widget',
        text: [
          widgets[widget] ? 'The widget is damaged' : 'The widget is deleted',
          ...linkCount ? [`${getCountText(linkCount, 'hotspot')} ${linkCount === 1 ? 'opens' : 'open'} this scene`] : [],
        ].join('. '),
      });
    }
    if (lost.has(scene)) {
      problems.push({
        sceneId,
        type: 'way',
        text: sources.length ? 'Only scenes without a way from the first one open this scene' : 'No hotspot opens this scene',
      });
    }
    return [
      ...problems,
      ...spots.filter(({ isUnplaced }) => isUnplaced).map(({ id: spotId, label }) => ({
        sceneId,
        spotId,
        type: /** @type {const} */ ('place'),
        text: `The hotspot "${label || spotId}" has no place yet`,
      })),
    ];
  });
}

export default getStoryProblems;
