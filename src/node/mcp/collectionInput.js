import { getVideoId, isVideoId } from '../../iso/collectionId.js';
import { getSrcFolder } from '../../iso/getSrcFolder.js';
import { configs, getCollection, videoConfigs } from '../CFG.js';
import { isInsideFolder } from '../files.js';
import { FolderSync } from '../FolderSync.js';

const COLLECTION_PROPERTY = {
  type: 'integer',
  minimum: 0,
  maximum: configs.length - 1,
  description: 'Index of the collection from cit_collections.',
};

/** Without videos the agent does not get the tools and the inputs for them */
export const HAS_VIDEOS = Object.keys(videoConfigs).length > 0;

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
 * @param {string} [findTool]
 */
export function createPathsProperty(description, maxItems, findTool = 'cit_find_images') {
  return {
    type: 'array',
    items: {
      type: 'string',
    },
    minItems: 1,
    maxItems,
    description: `${description} Use the paths from ${findTool}.`,
  };
}

/**
 * @param {number} [collection]
 * @returns {string | null} ID of the videos of a collection, null if it has no video service
 */
export function findVideosId(collection = 0) {
  let id = getVideoId(collection);
  return Object.hasOwn(videoConfigs, id) ? id : null;
}

/**
 * @param {number} [collection]
 * @returns {string}
 */
export function getVideosId(collection) {
  let id = findVideosId(collection);
  if (!id) {
    throw new Error(`The collection "${getCollection(collection).cfg.name}" has no videos. The user can choose a video service in the settings of the dashboard.`);
  }
  return id;
}

/**
 * @param {string[]} imgPaths
 * @param {CollectionId} [collectionIndex]
 * @returns {ImageEntries}
 */
export function getImagesByPath(imgPaths, collectionIndex) {
  let images = FolderSync.getImages(collectionIndex);
  let unknown = imgPaths.filter((imgPath) => !Object.hasOwn(images, imgPath));
  if (unknown.length) {
    throw new Error(`Not in the collection: ${unknown.join(', ')}. Use the paths from ${isVideoId(collectionIndex) ? 'cit_find_videos' : 'cit_find_images'}. New files get there after cit_sync.`);
  }
  return imgPaths.map((imgPath) => [imgPath, images[imgPath]]);
}

/**
 * The data file comes from git, so its paths are checked before a local file is written or deleted
 * @param {string[]} paths
 * @param {number} [collection]
 * @returns {string[]}
 */
export function getLocalSelection(paths, collection) {
  let { imgSrcFolder } = getCollection(collection).cfg;
  return getImagesByPath(paths, collection).map(([imgPath]) => {
    if (!isInsideFolder(imgSrcFolder, imgPath)) {
      throw new Error(`The path is outside of the image folder: ${imgPath}`);
    }
    return imgPath;
  });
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
