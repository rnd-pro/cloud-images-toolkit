import { runLimited } from '../iso/runLimited.js';
import { getLocalUrl } from './getLocalUrl.js';

const FILES_LIMIT = 4;

/**
 * Saves the files to the image folder, the server uploads them to the CDN after that
 * @param {import('./uploadPlan.js').UploadFile[]} files
 * @param {number} collectionIndex
 * @param {boolean} [isReplacing] - without it an existing image is never changed
 * @returns {Promise<string[]>} reasons for the files that are not saved
 */
export async function uploadFiles(files, collectionIndex, isReplacing = false) {
  /** @type {string[]} */
  let errors = [];
  await runLimited(files, FILES_LIMIT, async ({ imgPath, file }) => {
    try {
      let response = await window.fetch(getLocalUrl(collectionIndex, imgPath, isReplacing ? {
        replace: 1,
      } : {}), {
        method: 'PUT',
        body: file,
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
    } catch (error) {
      let isOffline = error instanceof TypeError;
      errors.push(`${file.name}: ${isOffline ? 'no connection to the CIT server' : error.message}`);
    }
  });
  return errors;
}

export default uploadFiles;
