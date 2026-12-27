import fs from 'fs';
import path from 'path';
import { getSrcFolder } from '../../iso/getSrcFolder.js';
import { getCollection } from '../CFG.js';
import { DEFAULT_IMG_TYPES } from '../compareImages.js';
import FolderSync from '../FolderSync.js';
import { getUploadedId } from '../getUploadedId.js';
import { checkAgentsAllowed } from './agentLimit.js';
import { AiImages } from './AiImages.js';

/** @type {Record<string, string[]>} */
const EXTENSIONS = {
  jpg: [
    'jpg',
    'jpeg',
  ],
};

/**
 * @param {CITConfig} cfg
 * @param {string} name - path with or without the image folder and the extension
 * @param {string} type - of the picture
 * @returns {string}
 */
function getNewPath(cfg, name, type) {
  let extensions = (EXTENSIONS[type] || [type]).filter((extension) => cfg.imgTypes.includes(extension));
  if (!extensions.length) {
    throw new Error(`The picture is a ${type.toUpperCase()} file, and this collection takes only ${cfg.imgTypes.join(', ')}. The user can save it in another format in the dashboard.`);
  }
  let srcFolder = getSrcFolder(cfg);
  let subPath = path.posix.normalize(name.startsWith(srcFolder) ? name.slice(srcFolder.length) : name).replace(/^\/+/, '');
  let extension = path.posix.extname(subPath).slice(1).toLowerCase();
  let isImageType = [
    ...DEFAULT_IMG_TYPES,
    ...cfg.imgTypes,
  ].includes(extension);
  if (isImageType && !extensions.includes(extension)) {
    throw new Error(`The picture is a ${type.toUpperCase()} file. Give the path without the extension.`);
  }
  if (!subPath || subPath === '.' || subPath.endsWith('/')) {
    throw new Error('The path has no file name');
  }
  return `${srcFolder}${subPath}${extensions.includes(extension) ? '' : `.${extensions[0]}`}`;
}

/**
 * A picture that an agent has chosen becomes a new image, existing ones are never replaced
 * @param {Object} options
 * @param {number} options.collectionIndex
 * @param {string} options.id - of the AI picture
 * @param {string} options.name
 * @returns {Promise<string>} path of the uploaded image
 */
export async function saveAiImage({ collectionIndex, id, name }) {
  let { cfg } = getCollection(collectionIndex);
  checkAgentsAllowed(cfg);
  let aiImages = AiImages.get(cfg.ai);
  let picture = aiImages.readPicture(id);
  if (!picture) {
    throw new Error(`There is no ready picture with this ID: ${id}`);
  }
  let imgPath = getNewPath(cfg, name, picture.type);
  let localPath = FolderSync.findFile(imgPath, collectionIndex);
  // The upload of the same picture could have failed before
  if (!localPath || !fs.readFileSync(localPath).equals(picture.bytes)) {
    FolderSync.saveFile(imgPath, picture.bytes, {
      collectionIndex,
    });
  }
  await getUploadedId(collectionIndex, imgPath);
  aiImages.markSaved(id, imgPath);
  return imgPath;
}

export default saveAiImage;
