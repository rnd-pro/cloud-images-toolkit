import { countTags } from '../../iso/countTags.js';
import { isVideoId } from '../../iso/collectionId.js';
import { findImages } from '../../iso/findImages.js';
import { getSrcFolder } from '../../iso/getSrcFolder.js';
import { getFilesAndFolders } from '../../ui/getFilesAndFolders.js';
import { getCollection } from '../CFG.js';
import { FolderSync } from '../FolderSync.js';
import { getFolderPath } from './collectionInput.js';

/** @param {CloudImageDescriptor[]} images */
function countWithoutDescription(images) {
  return images.filter(({ alt }) => !alt).length;
}

/**
 * @param {CollectionId} collectionId
 * @param {string} folder
 * @returns {boolean}
 */
export function isInCollectionFolder(collectionId, folder) {
  return `${folder}/`.startsWith(getSrcFolder(getCollection(collectionId).cfg));
}

/**
 * @param {CollectionId} collectionId
 * @param {string} [folder]
 */
export function getOverview(collectionId, folder) {
  let name = isVideoId(collectionId) ? 'videos' : 'images';
  let images = FolderSync.getImages(collectionId);
  let folderPath = getFolderPath(getCollection(collectionId).cfg, folder);
  let { files, folders } = getFilesAndFolders(Object.keys(images), folderPath);
  let folderImages = findImages(images, {
    folder: folderPath,
  }).map((imgPath) => images[imgPath]);
  return {
    folder: folderPath,
    [name]: folderImages.length,
    withoutDescription: countWithoutDescription(folderImages),
    [`${name}WithoutSubfolder`]: files.length,
    subfolders: folders.map(({ path, content }) => ({
      folder: path,
      [name]: content.length,
      withoutDescription: countWithoutDescription(content.map((imgPath) => images[imgPath])),
    })),
    tags: Object.fromEntries(countTags(folderImages)),
  };
}
