import fs from 'fs';
import path from 'path';
import { imageSize } from 'image-size';
import { getAspectRatio } from '../iso/getAspectRatio.js';
import { CDN_REQUESTS_LIMIT, uploadToCdn } from './cdn.js';
import { findFiles, getContentHash, getFileHash } from './files.js';
import { findVersion, getCurrentVersion, getUsedIds, isOldVersion, setVersion } from './imageVersions.js';
import { waitFor } from './request.js';
import { runLimited } from './runLimited.js';
import { SyncData } from './SyncData.js';

const DEFAULT_IMG_TYPES = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'];
const UPLOAD_RETRIES = 3;

/**
 * @param {string} imgPath
 * @param {Uint8Array} imgBytes
 */
function getFileInfo(imgPath, imgBytes) {
  let { width, height } = imageSize(new Uint8Array(imgBytes));
  return {
    imageName: imgPath.split('/').pop(),
    width: width.toString(),
    height: height.toString(),
    aspectRatio: getAspectRatio(width, height),
    srcFormat: imgPath.split('.').pop().toUpperCase(),
  };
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
 * @param {string} firstPath
 * @param {string} secondPath
 * @returns {boolean} true if only the case of letters or their Unicode form is different
 */
function isSameName(firstPath, secondPath) {
  return firstPath.normalize().toLowerCase() === secondPath.normalize().toLowerCase();
}

/** Uploads new and changed images of one collection and follows moved files. Files are compared by their content */
export class CollectionSync {

  /** @type {Collection} */
  #collection;
  /** @type {SyncData} */
  #syncData;
  /** @type {((result: SyncResult) => void) | undefined} */
  #onUpdate;
  /**
   * Local images found by the last check, by path
   * @type {Map<string, string>}
   */
  #hashes = new Map();
  /**
   * The same for the check before it: shows what changed while CIT is running
   * @type {Map<string, string>}
   */
  #previousHashes = new Map();
  #isRunning = false;
  #isQueued = false;

  /**
   * @param {Collection} collection
   * @param {(result: SyncResult) => void} [onUpdate]
   */
  constructor(collection, onUpdate) {
    this.#collection = collection;
    this.#syncData = SyncData.get(collection.cfg);
    this.#onUpdate = onUpdate;
  }

  /**
   * Only one run works at a time: parallel runs upload the same image twice.
   * A call during a run starts one more run after it
   */
  async start() {
    this.#isQueued = true;
    if (this.#isRunning) {
      return;
    }
    this.#isRunning = true;
    try {
      while (this.#isQueued) {
        this.#isQueued = false;
        let result = await this.#runWithRetries();
        if (result.done || result.failed) {
          this.#log(result.failed ? 'Uploading finished with errors' : 'Uploading finished successfully');
          this.#onUpdate?.(result);
        }
      }
    } catch (error) {
      this.#logError('Sync error', error);
    } finally {
      this.#isRunning = false;
    }
  }

  /** @param {string} text */
  #log(text) {
    console.log(`[${this.#collection.cfg.name}] ${text}`);
  }

  /**
   * @param {string} text
   * @param {Error} error
   */
  #logError(text, error) {
    console.error(`🔴 [${this.#collection.cfg.name}] ${text}:`, error.message || error);
  }

  /** @returns {Promise<SyncResult>} */
  async #runWithRetries() {
    let done = 0;
    let failed = 0;
    for (let attempt = 0; attempt <= UPLOAD_RETRIES; attempt++) {
      if (attempt) {
        await waitFor(2000);
      }
      let result = await this.#run();
      done += result.done;
      failed = result.failed;
      if (!failed) {
        break;
      }
    }
    return {
      done,
      failed,
    };
  }

  /** @returns {Promise<SyncResult>} */
  async #run() {
    let done = 0;
    let failed = 0;

    /**
     * @param {string} imgPath
     * @param {() => Promise<any>} action
     */
    let tryAction = async (imgPath, action) => {
      try {
        return await action();
      } catch (error) {
        // The file can be deleted in the meantime
        if (error.code !== 'ENOENT') {
          this.#logError(`Error uploading image "${imgPath}"`, error);
          failed++;
        }
      }
    };

    let { cfg } = this.#collection;
    this.#previousHashes = this.#hashes;
    this.#hashes = new Map();
    for (let imgPath of findFiles(cfg.imgSrcFolder, cfg.imgTypes?.length ? cfg.imgTypes : DEFAULT_IMG_TYPES)) {
      await tryAction(imgPath, async () => this.#hashes.set(imgPath, await getFileHash(imgPath)));
    }

    this.#addMissingHashes();
    // Files with the same content go one after another, so the content is uploaded once
    let groups = Object.values(Object.groupBy(this.#findChanged(), (imgPath) => this.#hashes.get(imgPath)));
    await runLimited(groups, CDN_REQUESTS_LIMIT, async (group) => {
      for (let imgPath of group) {
        if (await tryAction(imgPath, () => this.#publish(imgPath))) {
          done++;
        }
      }
    });

    this.#syncData.save();
    return {
      done,
      failed,
    };
  }

  /** @returns {string[]} */
  #findChanged() {
    let images = this.#syncData.read();
    /** @type {string[]} */
    let outdated = [];
    let changed = [...this.#hashes].filter(([imgPath, sha256]) => {
      if (!Object.hasOwn(images, imgPath)) {
        return true;
      }
      let previousHash = this.#previousHashes.get(imgPath);
      if (isOldVersion(images[imgPath], sha256) && (!previousHash || previousHash === sha256)) {
        // The file did not change, the sync data did: a new version was uploaded on another computer
        outdated.push(imgPath);
        return false;
      }
      return images[imgPath].sha256 !== sha256;
    }).map(([imgPath]) => imgPath);

    if (outdated.length) {
      this.#log(`🟡 Local files with an old version of the image: ${outdated.length}. Select them in the dashboard and press "Download remotes" to update them: ${outdated.join(', ')}`);
    }
    return changed;
  }

  /** CIT 1.x did not store hashes. A local file with the stored size counts as already uploaded */
  #addMissingHashes() {
    let hashes = this.#hashes;
    let images = this.#syncData.read();
    let uploaded = [...hashes.keys()].filter((imgPath) => {
      return Object.hasOwn(images, imgPath) && !images[imgPath].sha256 && hasStoredSize(imgPath, images[imgPath]);
    });
    if (!uploaded.length && this.#syncData.isSorted) {
      return;
    }
    this.#syncData.update((data) => {
      uploaded.filter((imgPath) => Object.hasOwn(data, imgPath)).forEach((imgPath) => {
        data[imgPath].sha256 ??= hashes.get(imgPath);
      });
    });
    this.#syncData.save();
  }

  /**
   * @param {string} imgPath
   * @returns {Promise<boolean>} false if the image is already up to date
   */
  async #publish(imgPath) {
    let imgBytes = await fs.promises.readFile(imgPath);
    let sha256 = getContentHash(imgBytes);
    let fileInfo = getFileInfo(imgPath, imgBytes);
    let images = this.#syncData.read();
    let isNew = !Object.hasOwn(images, imgPath);
    if (!isNew && images[imgPath].sha256 === sha256) {
      return false;
    }

    let copies = Object.keys(images).filter((key) => key !== imgPath && images[key].sha256 === sha256);
    let movedFrom = isNew ? this.#findMoved(imgPath, copies) : undefined;
    let version = movedFrom ? getCurrentVersion(images[movedFrom]) : findVersion(Object.values(images), sha256);
    if (movedFrom) {
      this.#log(`Image moved: ${movedFrom} to ${imgPath}`);
    } else if (version) {
      this.#log(`The CDN already has this image: ${imgPath}`);
    } else {
      this.#log(`Uploading image: ${imgPath}`);
      version = {
        ...await uploadToCdn(this.#collection, {
          bytes: imgBytes,
          fileName: fileInfo.imageName,
          imgPath,
          sha256,
          isIdUsed: (cdnId) => getUsedIds(Object.values(this.#syncData.read())).has(cdnId),
        }),
        sha256,
      };
    }

    this.#syncData.update((data) => {
      let { alt = '', tags = [] } = data[copies[0]] || {};
      let image = data[imgPath] || data[movedFrom] || {
        ...version,
        ...fileInfo,
        alt,
        tags,
      };
      data[imgPath] = {
        ...setVersion(image, version),
        ...fileInfo,
      };
      if (movedFrom) {
        delete data[movedFrom];
      }
    });
    return true;
  }

  /**
   * @param {string} imgPath
   * @param {string[]} copies - paths of the collection images with the same content
   * @returns {string | undefined} the previous path of the image
   */
  #findMoved(imgPath, copies) {
    // An image without a local file is normal, so only a file that was here a moment ago counts as moved
    let moved = copies.filter((key) => {
      return !this.#hashes.has(key) && (isSameName(key, imgPath) || (this.#previousHashes.has(key) && !fs.existsSync(key)));
    });
    return moved.find((key) => path.basename(key) === path.basename(imgPath)) ?? moved[0];
  }

}

export default CollectionSync;
