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
export function findImages(images, { srcFolder = '', folder = '', query = '', tags = [], withoutDescription = false } = {}) {
  let words = normalize(query).split(/\s+/).filter(Boolean);
  let tagNames = tags.map((tag) => normalize(tag).trim()).filter(Boolean);
  return sortBySubNumber(Object.keys(images).filter((imgPath) => {
    let { alt } = images[imgPath];
    let imageTags = (images[imgPath].tags || []).map(normalize);
    let text = [
      normalize(imgPath.replace(srcFolder, '')),
      normalize(alt || ''),
      ...imageTags,
    ].join('\n');
    return imgPath.startsWith(folder)
      && words.every((word) => text.includes(word))
      && tagNames.every((tag) => imageTags.includes(tag))
      && (!withoutDescription || !alt);
  }));
}

export default findImages;
