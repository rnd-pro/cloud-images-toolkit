import { fillTpl } from '../iso/fillTpl.js';
import { getVariantsNum } from '../iso/getVariantsNum.js';
import { getWidgetType } from './widgetTypes.js';

const PICTURE_SIZE = 300;

/** Lists with a value for each image */
const VALUE_LISTS = [
  'captions',
  'filters',
];

/**
 * @param {WidgetData} data
 * @returns {'cdnIdList' | 'srcList'} the list that the widget takes its images from
 */
export function getImageListName({ cdnIdList, srcList }) {
  return !cdnIdList?.length && srcList?.length ? 'srcList' : 'cdnIdList';
}

/** @param {WidgetData} data */
export let getImageCount = (data) => data[getImageListName(data)]?.length || 0;

/**
 * @param {WidgetData} data
 * @param {Map<string, string>} pathsById - paths of the images in the collection
 * @returns {string[]} paths, or URLs of images that are not in the collection
 */
export function getWidgetImages(data, pathsById) {
  if (!getWidgetType(data.imsType).hasImages) {
    return [];
  }
  let images = data[getImageListName(data)] || [];
  if (getImageListName(data) === 'srcList') {
    return images;
  }
  let sizes = getVariantsNum(data.variants || []);
  let variant = sizes.find((size) => size >= PICTURE_SIZE) ?? sizes.at(-1) ?? data.maxVariantName ?? '';
  return images.map((cdnId) => pathsById.get(cdnId) || fillTpl(data.urlTemplate || '', {
    UID: cdnId,
    VARIANT: variant,
  }));
}

/**
 * @param {WidgetData} data
 * @param {Map<string, string>} pathsById
 * @returns {string[]} the first one is shown at once, the others when the pointer moves over the preview
 */
export function getWidgetPictures(data, pathsById) {
  if (data.coverUrl) {
    return [data.coverUrl];
  }
  let images = getWidgetImages(data, pathsById);
  let start = Math.max(0, (data.startFrame || 1) - 1);
  return [...images.slice(start), ...images.slice(0, start)];
}

/**
 * Captions and filters stay with their images
 * @param {WidgetData} data
 * @param {number[]} order - old positions of the images that stay in the widget
 * @returns {WidgetData}
 */
export function orderImages(data, order) {
  let listName = getImageListName(data);
  let result = {
    ...data,
    [listName]: order.map((index) => data[listName][index]),
  };
  VALUE_LISTS.filter((name) => data[name]?.length).forEach((name) => {
    let values = order.map((index) => data[name][index] ?? '');
    result[name] = values.slice(0, values.findLastIndex(Boolean) + 1);
  });
  if (data.startFrame > order.length) {
    result.startFrame = 1;
  }
  return result;
}

/**
 * @param {number} count
 * @param {Set<number>} moved
 * @param {number} position - the moved images are put before the image that has this position now
 * @returns {number[]} order for `orderImages()`
 */
export function getMovedOrder(count, moved, position) {
  let indexes = Array.from({
    length: count,
  }, (_, index) => index);
  let rest = indexes.filter((index) => !moved.has(index));
  let place = rest.filter((index) => index < position).length;
  return rest.toSpliced(place, 0, ...indexes.filter((index) => moved.has(index)));
}

/**
 * @param {WidgetData} data
 * @param {number} index
 * @param {string} caption
 * @returns {WidgetData}
 */
export function withCaption(data, index, caption) {
  let captions = Array.from({
    length: getImageCount(data),
  }, (_, i) => i === index ? caption : data.captions?.[i] ?? '');
  return {
    ...data,
    captions: captions.slice(0, captions.findLastIndex(Boolean) + 1),
  };
}
