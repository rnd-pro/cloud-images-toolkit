import { sortBySubNumber } from './sortBySubNumber.js';

/**
 * @param {string} text
 * @returns {string}
 */
function normalize(text) {
  return text.normalize().toLowerCase();
}

/**
 * @param {string} query
 * @returns {(texts: string[]) => boolean} tells if all words of the query are in the texts
 */
export function createTextFilter(query) {
  let words = normalize(query).split(/\s+/).filter(Boolean);
  return (texts) => {
    let text = normalize(texts.join('\n'));
    return words.every((word) => text.includes(word));
  };
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {ImageFilter} [filter]
 * @returns {string[]} paths of the images that match all conditions
 */
export function findImages(images, { srcFolder = '', folder = '', query = '', tags = [], withoutDescription = false } = {}) {
  let hasQuery = createTextFilter(query);
  let tagNames = tags.map((tag) => normalize(tag).trim()).filter(Boolean);
  return sortBySubNumber(Object.keys(images).filter((imgPath) => {
    let { alt } = images[imgPath];
    let imageTags = (images[imgPath].tags || []).map(normalize);
    return imgPath.startsWith(folder)
      && hasQuery([imgPath.replace(srcFolder, ''), alt || '', ...imageTags])
      && tagNames.every((tag) => imageTags.includes(tag))
      && (!withoutDescription || !alt);
  }));
}

export default findImages;
