import { isTextMark } from './imageMark.js';

const STORAGE_KEY = 'cit-marks';

/**
 * The last watermarks of a collection
 * @typedef {{ text?: ImageMark, picture?: ImageMark }} LastMarks
 */

/** @returns {Record<string, LastMarks>} by the names of the collections */
function readAll() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

/**
 * @param {string} name - of the collection
 * @returns {LastMarks}
 */
export let readLastMarks = (name) => readAll()[name] || {};

/**
 * @param {string} name - of the collection
 * @param {ImageMark} mark
 */
export function saveLastMark(name, mark) {
  let marks = readAll();
  marks[name] = {
    ...marks[name],
    [isTextMark(mark) ? 'text' : 'picture']: mark,
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(marks));
}
