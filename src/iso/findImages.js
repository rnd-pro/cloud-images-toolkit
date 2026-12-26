import { sortBySubNumber } from './sortBySubNumber.js';

/**
 * @param {string} text
 * @returns {string}
 */
function normalize(text) {
  return text.normalize().toLowerCase();
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {ImageFilter} [filter]
 * @returns {string[]} paths of the images that match all conditions
 */
export function findImages(images, { folder = '', query = '', tag = '', withoutDescription = false } = {}) {
  let words = normalize(query).split(/\s+/).filter(Boolean);
  let tagName = normalize(tag).trim();
  return sortBySubNumber(Object.keys(images).filter((imgPath) => {
    let { alt, tags } = images[imgPath];
    let imageTags = (tags || []).map(normalize);
    let text = [
      normalize(imgPath),
      normalize(alt || ''),
      ...imageTags,
    ].join('\n');
    return imgPath.startsWith(folder)
      && words.every((word) => text.includes(word))
      && (!tagName || imageTags.includes(tagName))
      && (!withoutDescription || !alt);
  }));
}

export default findImages;
