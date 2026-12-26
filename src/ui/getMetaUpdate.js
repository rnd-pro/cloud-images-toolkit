/**
 * @typedef {Object} MetaChanges
 * @property {string} [alt] - an empty string removes the description
 * @property {string[]} [addedTags]
 * @property {string[]} [removedTags]
 */

/**
 * The other tags of the images are not touched
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {string[]} selection
 * @param {MetaChanges} changes
 * @returns {Object<string, Partial<CloudImageDescriptor>>} only the images and values that are really changed
 */
export function getMetaUpdate(images, selection, { alt, addedTags = [], removedTags = [] }) {
  /** @type {Object<string, Partial<CloudImageDescriptor>>} */
  let update = {};
  selection.forEach((imgPath) => {
    let image = images[imgPath];
    let oldTags = image.tags || [];
    let tags = [...new Set([...oldTags.filter((tag) => !removedTags.includes(tag)), ...addedTags])];
    /** @type {Partial<CloudImageDescriptor>} */
    let values = {
      ...(alt !== undefined && alt !== (image.alt || '') && {
        alt,
      }),
      ...(tags.join() !== oldTags.join() && {
        tags,
      }),
    };
    if (Object.keys(values).length) {
      update[imgPath] = values;
    }
  });
  return update;
}

export default getMetaUpdate;
