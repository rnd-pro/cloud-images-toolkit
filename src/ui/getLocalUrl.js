/**
 * @param {CollectionId} collectionIndex
 * @param {string} imgPath
 * @param {Record<string, string | number>} [params]
 * @returns {string} address of a file in the image folder
 */
export function getLocalUrl(collectionIndex, imgPath, params) {
  return `/local-images/${collectionIndex}?${new URLSearchParams({
    path: imgPath,
    ...params,
  })}`;
}

/**
 * @param {CollectionId} collectionIndex
 * @param {string} id
 * @returns {string} address of a result of the AI tools
 */
export function getAiPictureUrl(collectionIndex, id) {
  return `/ai-images/${collectionIndex}?${new URLSearchParams({
    path: id,
  })}`;
}

export default getLocalUrl;
