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

export default getLocalUrl;
