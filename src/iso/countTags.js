/**
 * @param {CloudImageDescriptor[]} images
 * @returns {Map<string, number>} number of images for each tag
 */
export function countTags(images) {
  let tags = new Map();
  images.forEach((image) => {
    image.tags?.forEach((tag) => {
      tags.set(tag, (tags.get(tag) || 0) + 1);
    });
  });
  return tags;
}

export default countTags;
