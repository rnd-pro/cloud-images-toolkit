import { NO_CROP, getChangedEdits, hasLight, hasMark, setRatio } from './imageEdits.js';

/** @typedef {import('./imageEdits.js').FullEdits} FullEdits */

/** @typedef {'crop' | 'light' | 'mark'} EditPart */

/**
 * Edits that can be pasted to other images of the collection
 * @typedef {Object} CopiedEdits
 * @property {number} collectionIndex
 * @property {string} imgPath
 * @property {string} cdnId - of the version that is shown for them
 * @property {FullEdits} edits
 */

/** @type {Record<EditPart, string>} */
export const PART_NAMES = {
  crop: 'Crop and rotate',
  light: 'Light and color',
  mark: 'Watermark',
};

/** @param {FullEdits} edits */
export function hasCrop(edits) {
  let changes = getChangedEdits(edits);
  return Object.keys(NO_CROP).some((name) => name in changes);
}

/** @type {Record<EditPart, (edits: FullEdits) => boolean>} */
const CHECKS = {
  crop: hasCrop,
  light: hasLight,
  mark: hasMark,
};

/**
 * @param {FullEdits} edits
 * @returns {EditPart[]} what is changed in the image
 */
export let getEditedParts = (edits) => /** @type {EditPart[]} */ (Object.keys(CHECKS)).filter((part) => CHECKS[part](edits));

/** @param {EditPart[]} parts */
export function getPartsText(parts) {
  let [first = '', ...rest] = parts.map((part) => PART_NAMES[part]);
  return [first, ...rest.map((name) => name.toLowerCase())].join(', ');
}

/**
 * The frame of one picture rarely fits another one
 * @param {FullEdits} copied
 * @returns {EditPart[]} what is pasted at first
 */
export function getFirstParts(copied) {
  let parts = getEditedParts(copied);
  return parts.length > 1 ? parts.filter((part) => part !== 'crop') : parts;
}

/**
 * @param {FullEdits} edits - of the image that gets the copied ones
 * @param {FullEdits} copied
 * @param {EditPart[]} parts - these parts are replaced, the others stay
 * @returns {FullEdits}
 */
export function pasteEdits(edits, copied, parts) {
  let names = parts.flatMap((part) => part === 'crop' ? Object.keys(NO_CROP) : [part]);
  return {
    ...edits,
    ...Object.fromEntries(names.map((name) => [name, copied[name]])),
  };
}

/**
 * The frame is saved in shares of the picture, so in another picture it can lose its proportions
 * @param {FullEdits} edits
 * @param {import('./imageView.js').Size} source
 * @returns {FullEdits}
 */
export let fitRatio = (edits, source) => edits.ratio ? setRatio(edits, source, edits.ratio) : edits;
