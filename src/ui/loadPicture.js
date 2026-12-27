import { getLocalUrl } from './getLocalUrl.js';
import { requestFile } from './uploadFiles.js';

/**
 * @param {string} url
 * @param {AbortSignal} signal
 * @returns {Promise<HTMLImageElement>} its `src` must be revoked when it is not needed any more
 */
export async function loadPicture(url, signal) {
  let response = await requestFile(url, {
    signal,
  });
  let picture = new Image();
  picture.draggable = false;
  picture.src = URL.createObjectURL(await response.blob());
  await picture.decode();
  return picture;
}

/**
 * The version of an image that is edited
 * @typedef {Object} EditSource
 * @property {number} collectionIndex
 * @property {string} imgPath
 * @property {string} source - CDN ID
 */

/**
 * @param {EditSource} source
 * @param {AbortSignal} signal
 */
export let loadSource = ({ collectionIndex, imgPath, source }, signal) => loadPicture(getLocalUrl(collectionIndex, imgPath, {
  version: source,
}), signal);

export default loadPicture;
