import { findImages } from '../iso/findImages.js';
import { getFilesAndFolders } from './getFilesAndFolders.js';

/**
 * @typedef {Object} GridItem
 * @property {string} id - path of the image or the folder
 * @property {string} name
 * @property {boolean} isFolder
 * @property {string[]} content - paths of the images, a folder has the ones of its subfolders too
 * @property {string[]} newPaths - the same for the images that are not uploaded yet, they can not be selected
 * @property {string[]} [pictures] - if the preview is not made of the content
 * @property {number | string} [count]
 * @property {string} [icon] - kind of the item
 * @property {string} [hint]
 * @property {boolean} [isBroken]
 * @property {'running' | 'failed'} [state] - of a picture that is not ready
 * @property {boolean} [isEdited]
 * @property {CloudImageDescriptor} [video]
 * @property {string} [otherService] - name of the service of a video that is not moved to the current one
 */

/** @typedef {'name' | 'date' | 'size' | 'duration'} SortType */

/** @param {CloudImageDescriptor} image */
let getArea = ({ width, height }) => Number(width) * Number(height) || 0;

/**
 * The found images are already sorted by name
 * @type {Record<Exclude<SortType, 'name'>, (a: CloudImageDescriptor, b: CloudImageDescriptor) => number>}
 */
const SORTERS = {
  date: (a, b) => (b.uploadDate || '').localeCompare(a.uploadDate || ''),
  size: (a, b) => getArea(b) - getArea(a),
  duration: (a, b) => (b.duration || 0) - (a.duration || 0),
};

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images - new images have no `cdnId`
 * @param {ImageFilter & { sortBy: SortType, isSortReversed: boolean }} options
 * @returns {GridItem[]} folders are always before images
 */
export function getGridItems(images, { sortBy, isSortReversed, ...filter }) {
  let { files, folders } = getFilesAndFolders(findImages(images, filter), filter.folder);
  let sorter = SORTERS[sortBy];
  if (sorter) {
    files.sort((a, b) => sorter(images[a], images[b]));
  } else if (isSortReversed) {
    folders.reverse();
  }
  if (isSortReversed) {
    files.reverse();
  }
  /** @param {string[]} imgPaths */
  let getContent = (imgPaths) => ({
    content: imgPaths.filter((imgPath) => images[imgPath].cdnId),
    newPaths: imgPaths.filter((imgPath) => !images[imgPath].cdnId),
  });
  return [
    ...folders.map(({ name, path, content }) => ({
      id: path,
      name,
      isFolder: true,
      ...getContent(content),
    })),
    ...files.map((imgPath) => ({
      id: imgPath,
      name: imgPath.split('/').pop(),
      isFolder: false,
      isEdited: Boolean(images[imgPath].edits),
      ...getContent([
        imgPath,
      ]),
    })),
  ];
}

export default getGridItems;
