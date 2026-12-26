import { createTextFilter } from '../iso/findImages.js';
import { compareBySubNumber } from '../iso/sortBySubNumber.js';
import { getWidgetPictures } from './widgetImages.js';

/** @typedef {'date' | 'name'} StorySortType */

/** @typedef {import('./getGridItems.js').GridItem & { date: string }} StoryItem */

/**
 * @type {Record<StorySortType, (a: StoryItem, b: StoryItem) => number>}
 */
const SORTERS = {
  date: (a, b) => b.date.localeCompare(a.date),
  name: (a, b) => compareBySubNumber(a.name, b.name),
};

/**
 * @param {Story} story
 * @param {Record<string, WidgetFile>} widgets
 * @param {Map<string, string>} pathsById
 * @returns {string[]} pictures of the first scene that has them
 */
export function getStoryPictures({ scenes }, widgets, pathsById) {
  return scenes.map(({ widget }) => {
    let data = widgets[widget]?.data;
    return data ? getWidgetPictures(data, pathsById) : [];
  }).find(({ length }) => length) || [];
}

/**
 * @param {Record<string, import('./getStories.js').SavedStory>} stories
 * @param {Object} options
 * @param {Record<string, WidgetFile>} options.widgets
 * @param {Map<string, string>} options.pathsById
 * @param {string} options.query
 * @param {StorySortType} options.sortBy
 * @param {boolean} options.isSortReversed
 * @returns {StoryItem[]}
 */
export function getStoryItems(stories, { widgets, pathsById, query, sortBy, isSortReversed }) {
  let hasQuery = createTextFilter(query);
  let items = Object.entries(stories).map(([id, { story, date, error }]) => ({
    id,
    name: story?.name || id,
    isFolder: false,
    content: [id],
    newPaths: [],
    pictures: story ? getStoryPictures(story, widgets, pathsById) : [],
    count: story?.scenes.length ?? '',
    icon: error ? 'error' : 'auto_stories',
    hint: error ? `The story is damaged: ${error}` : story.name,
    isBroken: Boolean(error),
    date,
  })).filter(({ id, name }) => hasQuery([
    id,
    name,
    ...stories[id].story?.scenes.map((scene) => scene.name) || [],
  ])).sort(SORTERS[sortBy]);
  return isSortReversed ? items.reverse() : items;
}
