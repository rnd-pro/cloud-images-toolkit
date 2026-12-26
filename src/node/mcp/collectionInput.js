import { configs } from '../CFG.js';
import { FolderSync } from '../FolderSync.js';

const COLLECTION_PROPERTY = {
  type: 'integer',
  minimum: 0,
  maximum: configs.length - 1,
  description: 'Index of the collection from cit_collections.',
};

/** @typedef {[imgPath: string, image: CloudImageDescriptor][]} ImageEntries */

/**
 * With several collections the agent always has to name one, so a change never goes to the wrong place
 * @param {Record<string, object>} [properties]
 * @param {string[]} [required]
 * @returns {Record<string, unknown>}
 */
export function createCollectionSchema(properties = {}, required = []) {
  return {
    type: 'object',
    properties: {
      collection: COLLECTION_PROPERTY,
      ...properties,
    },
    required: configs.length > 1 ? ['collection', ...required] : required,
    additionalProperties: false,
  };
}

/**
 * @param {string} description
 * @param {number} maxItems
 */
export function createPathsProperty(description, maxItems) {
  return {
    type: 'array',
    items: {
      type: 'string',
    },
    minItems: 1,
    maxItems,
    description: `${description} Use the paths from cit_find_images.`,
  };
}

/**
 * @param {string[]} imgPaths
 * @param {number} [collectionIndex]
 * @returns {ImageEntries}
 */
export function getImagesByPath(imgPaths, collectionIndex) {
  let images = FolderSync.getImages(collectionIndex);
  let unknown = imgPaths.filter((imgPath) => !Object.hasOwn(images, imgPath));
  if (unknown.length) {
    throw new Error(`Not in the collection: ${unknown.join(', ')}. Use the paths from cit_find_images. New files get there after cit_sync.`);
  }
  return imgPaths.map((imgPath) => [imgPath, images[imgPath]]);
}

/**
 * @param {CITConfig} cfg
 * @returns {string} the image folder in the form that image paths start with
 */
export function getSrcFolder({ imgSrcFolder }) {
  return `${imgSrcFolder}/`.replace(/\/+$/, '/');
}

/**
 * @param {CITConfig} cfg
 * @param {string} [folder] - with or without the path of the image folder
 * @returns {string} beginning of the paths of the images in this folder
 */
export function getFolderPath(cfg, folder = '') {
  let srcFolder = getSrcFolder(cfg);
  let folderPath = `${folder}/`.replace(/\/+$/, '/');
  let subfolder = folderPath.startsWith(srcFolder) ? folderPath.slice(srcFolder.length) : folderPath;
  return srcFolder + subfolder.replace(/^(\.?\/)+/, '');
}
