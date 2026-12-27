import { getCollectionIndex, isVideoId } from '../iso/collectionId.js';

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
