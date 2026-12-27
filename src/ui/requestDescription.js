import { WsClient } from './WsClient.js';

/**
 * Asks the AI service about one image, nothing is saved
 * @param {CollectionId} collectionIndex
 * @param {string} imgPath
 * @returns {Promise<AiDescription>}
 */
export async function requestDescription(collectionIndex, imgPath) {
  let { error, ...description } = await WsClient.request('AI_DESCRIBE', {
    collectionIndex,
    imgPath,
  });
  if (error) {
    throw new Error(error);
  }
  return /** @type {AiDescription} */ (description);
}

export default requestDescription;
