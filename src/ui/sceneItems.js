import { getWidgetPictures } from './widgetImages.js';
import { getWidgetType } from './widgetTypes.js';

/**
 * @typedef {Object} SceneItem
 * @property {string} id
 * @property {string} name
 * @property {string} type
 * @property {string} note
 * @property {string[]} pictures
 * @property {string} icon - instead of the pictures
 * @property {boolean} isBroken - it has no working widget
 * @property {boolean} isMarked - it has another problem
 * @property {boolean} isCurrent
 */

/**
 * Scenes for the list and for the map
 * @param {Story} story
 * @param {Object} options
 * @param {Record<string, WidgetFile>} options.widgets
 * @param {Map<string, string>} options.pathsById
 * @param {StoryProblem[]} options.problems
 * @param {string} options.sceneId - the opened scene
 * @returns {SceneItem[]}
 */
export function getSceneItems({ scenes }, { widgets, pathsById, problems, sceneId }) {
  return scenes.map(({ id, name, widget }, index) => {
    let data = widgets[widget]?.data;
    let { name: type, icon } = getWidgetType(data?.imsType);
    return {
      id,
      name,
      type: data ? type : widgets[widget] ? 'Damaged widget' : 'Deleted widget',
      note: index ? '' : 'First',
      pictures: data ? getWidgetPictures(data, pathsById) : [],
      icon: data ? icon : 'error',
      isBroken: !data,
      isMarked: Boolean(data) && problems.some((problem) => problem.sceneId === id),
      isCurrent: id === sceneId,
    };
  });
}

export default getSceneItems;
