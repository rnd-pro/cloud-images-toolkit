/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} items - images or videos
 * @param {string[]} [paths]
 * @returns {[string, string][]} paths by the IDs of all versions
 */
export function getVersionPaths(items, paths = Object.keys(items)) {
  return paths.flatMap((imgPath) => [
    items[imgPath],
    ...items[imgPath].oldVersions || [],
  ].map(({ cdnId }) => /** @type {[string, string]} */ ([cdnId, imgPath])));
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {Readonly<Object<string, CloudImageDescriptor>>} videos - a widget with an old video still has the name of its file
 * @returns {Map<string, string>}
 */
export function getPathsById(images, videos) {
  return new Map([
    ...getVersionPaths(videos),
    ...Object.entries(images).map(([imgPath, { cdnId }]) => /** @type {[string, string]} */ ([cdnId, imgPath])),
  ]);
}

export default getPathsById;
