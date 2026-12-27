import { createTextFilter } from '../iso/findImages.js';
import { compareBySubNumber } from '../iso/sortBySubNumber.js';
import { getImageCount } from '../iso/widgetImageList.js';
import { getWidgetImages, getWidgetPictures } from './widgetImages.js';
import { getWidgetType } from './widgetTypes.js';

/** @typedef {'date' | 'name' | 'type'} WidgetSortType */

/** @typedef {import('./getGridItems.js').GridItem & { type: string, date: string }} WidgetItem */

/**
 * @type {Record<WidgetSortType, (a: WidgetItem, b: WidgetItem) => number>}
 */
const SORTERS = {
  date: (a, b) => b.date.localeCompare(a.date),
  name: (a, b) => compareBySubNumber(a.name, b.name),
  type: (a, b) => compareBySubNumber(a.type, b.type) || compareBySubNumber(a.name, b.name),
};

/** @param {WidgetData} data */
function getFileUrl({ srcList, sources, hlsSrc, youtubeId }) {
  return srcList?.[0] || sources?.[0]?.src || hlsSrc || youtubeId || '';
}

/** @param {string} url */
function getFileName(url) {
  if (url.startsWith('data:')) {
    return '';
  }
  let name = url.split(/[?#]/)[0].split('/').pop();
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/**
 * @param {WidgetData} data
 * @param {Map<string, string>} pathsById - paths of the images and videos in the collection
 * @param {string} srcFolder
 * @returns {string} folder of the images. If there is no folder, name of the file or the type
 */
export function getWidgetName(data, pathsById, srcFolder) {
  // The addresses of other services have the ID too
  let videoId = data.youtubeId || data.hlsSrc?.split('/').find((/** @type {string} */ part) => pathsById.has(part));
  let cdnIds = data.cdnIdList || [videoId];
  let imgPath = cdnIds.map((cdnId) => pathsById.get(cdnId)).find(Boolean);
  if (imgPath) {
    let [fileName, folderName] = imgPath.replace(srcFolder, '').split('/').reverse();
    return cdnIds.length === 1 || !folderName ? fileName : folderName;
  }
  return getFileName(getFileUrl(data)) || getWidgetType(data.imsType).name;
}

/**
 * @param {Record<string, WidgetFile>} widgets
 * @param {Object} options
 * @param {Map<string, string>} options.pathsById
 * @param {string} options.srcFolder
 * @param {string} options.query
 * @param {string[]} options.types
 * @param {WidgetSortType} options.sortBy
 * @param {boolean} options.isSortReversed
 * @returns {WidgetItem[]}
 */
export function getWidgetItems(widgets, { pathsById, srcFolder, query, types, sortBy, isSortReversed }) {
  let hasQuery = createTextFilter(query);
  let items = Object.entries(widgets).map(([hash, { data, date, error }]) => {
    let { name: type, icon } = getWidgetType(data?.imsType);
    return {
      id: hash,
      name: data ? getWidgetName(data, pathsById, srcFolder) : hash,
      isFolder: false,
      content: [hash],
      newPaths: [],
      pictures: data ? getWidgetPictures(data, pathsById) : [],
      count: data && getImageCount(data) && getWidgetType(data.imsType).hasImages ? getImageCount(data) : '',
      icon: error ? 'error' : icon,
      hint: error ? `The file is damaged: ${error}` : type,
      isBroken: Boolean(error),
      type,
      date,
    };
  }).filter(({ id, name, type }) => {
    let { data } = widgets[id];
    return (!types.length || types.includes(data?.imsType))
      && hasQuery([id, name, type, ...data ? getWidgetImages(data, pathsById) : [], ...data?.captions || []]);
  }).sort(SORTERS[sortBy]);
  return isSortReversed ? items.reverse() : items;
}
