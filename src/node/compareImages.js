import fs from 'fs';
import { findFiles, getFileHash } from './files.js';
import { getFileInfo } from './getFileInfo.js';
import { isOldVersion } from './imageVersions.js';

export const DEFAULT_IMG_TYPES = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'];

/**
 * @param {CITConfig} cfg
 * @returns {string[]} file extensions
 */
export function getImgTypes({ imgTypes }) {
  return imgTypes?.length ? imgTypes : DEFAULT_IMG_TYPES;
}

/**
 * @param {string} imgPath
 * @param {CloudImageDescriptor} image
 * @returns {boolean}
 */
function hasStoredSize(imgPath, image) {
  if (!image.width || !image.height) {
    return true;
  }
  try {
    let { width, height } = getFileInfo(imgPath, fs.readFileSync(imgPath));
    return width === String(image.width) && height === String(image.height);
  } catch {
    return false;
  }
}

/**
 * @param {CITConfig} cfg
 * @param {(imgPath: string, error: Error) => void} onError
 * @returns {Promise<Map<string, string>>} content hashes of the local images by path
 */
export async function getLocalHashes(cfg, onError) {
  let { imgSrcFolder } = cfg;
  /** @type {Map<string, string>} */
  let hashes = new Map();
  // The folder is not in git, so there can be none after cloning
  let files = fs.existsSync(imgSrcFolder) ? findFiles(imgSrcFolder, getImgTypes(cfg)) : [];
  for (let imgPath of files) {
    try {
      hashes.set(imgPath, await getFileHash(imgPath));
    } catch (error) {
      // The file can be deleted in the meantime
      if (error.code !== 'ENOENT') {
        onError(imgPath, error);
      }
    }
  }
  return hashes;
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {Map<string, string>} hashes
 * @param {Map<string, string>} [previousHashes] - from an earlier check, shows which files were changed since then
 */
export function compareImages(images, hashes, previousHashes = new Map()) {
  let result = {
    /** @type {string[]} */
    added: [],
    /** @type {string[]} */
    changed: [],
    /**
     * The file did not change, the sync data did: a new version was uploaded on another computer
     * @type {string[]}
     */
    outdated: [],
    /**
     * CIT 1.x did not store hashes. A local file with the stored size counts as already uploaded
     * @type {string[]}
     */
    withoutHash: [],
  };
  hashes.forEach((sha256, imgPath) => {
    let image = Object.hasOwn(images, imgPath) ? images[imgPath] : null;
    let previousHash = previousHashes.get(imgPath);
    if (!image) {
      result.added.push(imgPath);
    } else if (image.sha256 === sha256) {
      return;
    } else if (!image.sha256 && hasStoredSize(imgPath, image)) {
      result.withoutHash.push(imgPath);
    } else if (isOldVersion(image, sha256) && (!previousHash || previousHash === sha256)) {
      result.outdated.push(imgPath);
    } else {
      result.changed.push(imgPath);
    }
  });
  return result;
}
