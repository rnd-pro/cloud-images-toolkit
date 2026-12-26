import { getImageCount } from '../iso/widgetImageList.js';
import { DIFFERENT, formatDate, getCommonValue } from './getFacts.js';
import { getWidgetImages } from './widgetImages.js';
import { getWidgetType, WIDGET_TYPES } from './widgetTypes.js';

/** @typedef {import('./getFacts.js').Fact} Fact */

/** @type {(name: string, text: string, value?: string) => Fact} */
let createFact = (name, text, value = '') => ({
  name,
  text,
  value,
});

/**
 * @param {string} hash
 * @param {WidgetFile} file
 * @param {Map<string, string>} pathsById
 * @param {string} srcFolder
 * @returns {Fact[]}
 */
export function getWidgetFacts(hash, { data, date, error }, pathsById, srcFolder) {
  if (error) {
    return [
      createFact('Damaged file', error, error),
      createFact('Saved', formatDate(date), date),
      createFact('Hash', hash, hash),
    ];
  }
  let images = getWidgetImages(data, pathsById);
  let folder = images[0]?.startsWith(srcFolder) ? images[0].slice(srcFolder.length).split('/').slice(0, -1).join('/') : '';
  let version = data.version || '';
  return [
    createFact('Type', getWidgetType(data.imsType).name),
    ...images.length ? [
      createFact('Images', [getImageCount(data), folder].filter(Boolean).join(', '), folder && `${srcFolder}${folder}/`),
    ] : [],
    createFact('Saved', formatDate(date), date),
    createFact('IMS version', version || 'Latest', version),
    createFact('Hash', hash, hash),
  ];
}

/**
 * @param {WidgetFile[]} files
 * @returns {Fact[]} what the widgets have in common
 */
export function getCommonWidgetFacts(files) {
  return [
    createFact('Type', getCommonValue(files.map(({ data }) => getWidgetType(data?.imsType).name)) ?? DIFFERENT),
    createFact('Saved', getCommonValue(files.map(({ date }) => formatDate(date))) ?? DIFFERENT),
  ];
}

/**
 * @param {WidgetFile[]} files
 * @returns {Fact[]} number of widgets of each type
 */
export function getWidgetListFacts(files) {
  return Object.entries(WIDGET_TYPES).map(([imsType, { name }]) => {
    return createFact(name, String(files.filter(({ data }) => data?.imsType === imsType).length));
  });
}
