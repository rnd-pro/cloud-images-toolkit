/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {Map<string, ActivityTask>} tasks
 * @returns {string[]} images that are only in the local folder, their uploading is not finished
 */
export function getNewPaths(images, tasks) {
  return [...tasks.values()].filter(({ imgPath, type, state }) => {
    return type === 'upload' && state !== 'done' && !Object.hasOwn(images, imgPath);
  }).map(({ imgPath }) => imgPath);
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {Map<string, ActivityTask>} tasks
 * @returns {Readonly<Object<string, CloudImageDescriptor>>} the new images have no `cdnId`
 */
export function withNewImages(images, tasks) {
  let newPaths = getNewPaths(images, tasks);
  return newPaths.length ? {
    ...images,
    ...Object.fromEntries(newPaths.map((imgPath) => [imgPath, {
      cdnId: '',
      uploadDate: new Date(tasks.get(imgPath).time).toISOString(),
      imageName: imgPath.split('/').pop(),
      alt: '',
      width: '',
      height: '',
      aspectRatio: '',
      srcFormat: '',
    }])),
  } : images;
}
