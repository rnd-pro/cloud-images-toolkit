import { NO_EDITS } from './imageEdits.js';
import { loadPicture } from './loadPicture.js';
import { getMimeType, renderEdits } from './renderEdits.js';
import { requestFile } from './uploadFiles.js';

/**
 * @param {string} url
 * @param {string} type - of the picture
 * @param {string} imgPath - of the file in the collection
 * @param {number} quality
 * @returns {Promise<Blob>} the picture as it was made, if the format stays
 */
export async function getAiImageFile(url, type, imgPath, quality) {
  let mimeType = getMimeType(imgPath);
  if (getMimeType(`.${type}`) === mimeType) {
    return (await requestFile(url)).blob();
  }
  let picture = await loadPicture(url, new AbortController().signal);
  try {
    return await renderEdits(picture, {
      ...NO_EDITS,
      quality,
    }, mimeType, null);
  } finally {
    URL.revokeObjectURL(picture.src);
  }
}

export default getAiImageFile;
