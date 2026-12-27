import { getLocalUrl } from './getLocalUrl.js';
import { getChangedEdits } from './imageEdits.js';
import { getMimeType, renderEdits } from './renderEdits.js';
import { requestFile } from './uploadFiles.js';
import { WsClient } from './WsClient.js';

/** @typedef {import('./loadPicture.js').EditSource} EditSource */

/**
 * @typedef {EditSource & {
 *   picture: HTMLImageElement,
 *   edits: import('./imageEdits.js').FullEdits,
 *   markPicture: HTMLImageElement | null,
 * }} EditedImage - the picture of the watermark is empty if it is a text
 */

/**
 * Nothing is changed if the local file has changes. They are lost only with `isReplacing`
 * @typedef {(isReplacing: boolean) => Promise<{ hasLocalChanges: boolean }>} SaveAction
 */

/**
 * @param {EditSource} image
 * @returns {SaveAction} makes the original current again
 */
export let getRestoring = ({ collectionIndex, imgPath, source }) => (isReplacing) => WsClient.request('RESTORE_VERSION', {
  collectionIndex,
  imgPath,
  cdnId: source,
  isReplacing,
});

/**
 * Draws the result
 * @param {EditedImage} image
 * @returns {Promise<SaveAction>} saves it as a new version. Without any edits the original is used
 */
export async function prepareEdits({ picture, edits, markPicture, ...image }) {
  let changes = getChangedEdits(edits);
  if (!Object.keys(changes).length) {
    return getRestoring(image);
  }
  let { collectionIndex, imgPath, source } = image;
  let body = await renderEdits(picture, edits, getMimeType(imgPath), markPicture);
  return async (isReplacing) => {
    let response = await requestFile(getLocalUrl(collectionIndex, imgPath, {
      edits: JSON.stringify({
        source,
        ...changes,
      }),
      ...(isReplacing && {
        replace: 1,
      }),
    }), {
      method: 'PUT',
      body,
    });
    return response.json();
  };
}

export default prepareEdits;
