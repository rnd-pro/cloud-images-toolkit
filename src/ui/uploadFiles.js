import { runLimited } from '../iso/runLimited.js';
import { getLocalUrl } from './getLocalUrl.js';

const FILES_LIMIT = 4;

/**
 * @param {string} url
 * @param {RequestInit} [options]
 * @returns {Promise<Response>}
 */
export async function requestFile(url, options) {
  let response = await window.fetch(url, options).catch((error) => {
    throw error instanceof TypeError ? new Error('no connection to the CIT server') : error;
  });
  if (!response.ok) {
    throw new Error(await response.text());
  }
  return response;
}

/**
 * Saves the files to the image folder, the server uploads them to the CDN after that
 * @param {import('./uploadPlan.js').UploadFile[]} files
 * @param {CollectionId} collectionIndex
 * @param {boolean} [isReplacing] - without it an existing image is never changed
 * @returns {Promise<string[]>} reasons for the files that are not saved
 */
export async function uploadFiles(files, collectionIndex, isReplacing = false) {
  /** @type {string[]} */
  let errors = [];
  await runLimited(files, FILES_LIMIT, async ({ imgPath, file }) => {
    try {
      await requestFile(getLocalUrl(collectionIndex, imgPath, isReplacing ? {
        replace: 1,
      } : {}), {
        method: 'PUT',
        body: file,
      });
    } catch (error) {
      errors.push(`${file.name}: ${error.message}`);
    }
  });
  return errors;
}

export default uploadFiles;
