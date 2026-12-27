import { getCollectionIndex, getVideoId, isVideoId } from '../iso/collectionId.js';
import { videoConfigs } from '../node/CFG.js';

/**
 * @param {CollectionId} [libraryId=0]
 * @param {(text: string) => void} [onError]
 * @returns {Promise<Object<string, CloudImageDescriptor>>}
 */
export async function getCloudImagesData(libraryId = 0, onError) {
  try {
    let response = await window.fetch(`./${isVideoId(libraryId) ? 'video-data' : 'sync-data'}/${getCollectionIndex(libraryId)}.json`);
    if (!response.ok) {
      throw new Error(await response.text());
    }
    return await response.json();
  } catch (err) {
    console.warn('CIT: No cloud images data found', err.message);
    onError?.(err.message);
    return {};
  }
}

/**
 * @param {number} collectionIndex
 * @returns {Promise<AiData | null>} null if the server does not answer
 */
export async function getAiData(collectionIndex) {
  try {
    let response = await window.fetch(`./ai-data/${collectionIndex}.json`);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

/**
 * @param {number} collectionIndex
 * @returns {Promise<Object<string, CloudImageDescriptor>>} empty if the collection has no videos
 */
export async function getVideosData(collectionIndex) {
  let videoId = getVideoId(collectionIndex);
  return Object.hasOwn(videoConfigs, videoId) ? getCloudImagesData(videoId) : {};
}
