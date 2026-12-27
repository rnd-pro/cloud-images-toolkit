import { parseAiPictureId } from '../../iso/aiPictureId.js';
import { fetchPreview, MIME_TYPES } from '../fetchPreview.js';
import { SyncData } from '../SyncData.js';

/** Enough for the service to see the details */
const REFERENCE_WIDTH = 1536;

/**
 * @param {{ bytes: Uint8Array, type: string }} file
 * @param {string} id - for the error text
 * @returns {{ bytes: Uint8Array, mimeType: string }}
 */
export function getAiFile({ bytes, type }, id) {
  if (!Object.hasOwn(MIME_TYPES, type)) {
    throw new Error(`An AI service can not see ${type.toUpperCase()} files: ${id}`);
  }
  return {
    bytes,
    mimeType: MIME_TYPES[type],
  };
}

/**
 * Images of the collection come from the CDN, because it has them in a suitable size
 * @param {string[]} ids
 * @param {Collection} collection
 * @param {import('./AiImages.js').AiImages} aiImages
 * @param {number} maxSize - bytes of all files together
 * @returns {Promise<{ bytes: Uint8Array, mimeType: string }[]>}
 */
export async function readReferences(ids, { cfg }, aiImages, maxSize) {
  let images = SyncData.get(cfg).read();
  let files = await Promise.all(ids.map(async (id) => {
    let file = parseAiPictureId(id) ? aiImages.readPicture(id)
      : Object.hasOwn(images, id) ? await fetchPreview(cfg, images[id], REFERENCE_WIDTH)
      : null;
    if (!file) {
      throw new Error(`The reference is not there any more: ${id}`);
    }
    return getAiFile(file, id);
  }));
  let size = files.reduce((sum, { bytes }) => sum + bytes.length, 0);
  if (size > maxSize) {
    let [sizeText, maxText] = [size, maxSize].map((value) => Math.ceil(value / 1024 / 1024));
    throw new Error(`The references are too large: ${sizeText} MB together, the service takes ${maxText} MB. Use fewer of them`);
  }
  return files;
}

export default readReferences;
