import fs from 'fs';
import path from 'path';
import { runLimited } from '../iso/runLimited.js';
import { Activity } from './Activity.js';
import { CDN_REQUESTS_LIMIT, uploadToCdn } from './cdn.js';
import { compareImages, getLocalHashes } from './compareImages.js';
import { getContentHash } from './files.js';
import { getFileInfo } from './getFileInfo.js';
import { findVersion, getCurrentVersion, getUsedIds, setVersion, withoutVersions } from './imageVersions.js';
import { getErrorMessage, waitFor } from './request.js';
import { SyncData } from './SyncData.js';

const UPLOAD_RETRIES = 3;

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
  /** @type {Activity} */
  #activity;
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
  /**
   * Images that are missing on the CDN and have to be uploaded again: IDs of the missing copies by path
   * @type {Map<string, string>}
   */
  #missingIds = new Map();
  #isQueued = false;
  /** @type {Promise<CollectionSyncResult> | null} */
  #running = null;

  /**
   * @param {Collection} collection
   * @param {(result: SyncResult) => void} [onUpdate]
   */
  constructor(collection, onUpdate) {
    this.#collection = collection;
    this.#syncData = SyncData.get(collection.cfg);
    this.#activity = Activity.get(collection.cfg);
    this.#onUpdate = onUpdate;
  }

  /**
   * Only one run works at a time: parallel runs upload the same image twice.
   * A call during a run starts one more run after it
   * @returns {Promise<CollectionSyncResult>} the result of all these runs, an error does not reject it
   */
  start() {
    this.#isQueued = true;
    this.#running ??= this.#runQueue();
    return this.#running;
  }

  /**
   * Uploads the local files of images that are missing on the CDN
   * @param {string[]} imgPaths
   * @returns {Promise<CollectionSyncResult>}
   */
  uploadAgain(imgPaths) {
    let images = this.#syncData.read();
    imgPaths.filter((imgPath) => Object.hasOwn(images, imgPath)).forEach((imgPath) => {
      this.#missingIds.set(imgPath, images[imgPath].cdnId);
    });
    return this.start();
  }

  /** @returns {Promise<CollectionSyncResult>} */
  async #runQueue() {
    /** @type {CollectionSyncResult} */
    let total = {
      name: this.#collection.cfg.name,
      done: 0,
      failed: 0,
      errors: [],
    };
    try {
      while (this.#isQueued) {
        this.#isQueued = false;
        let result = await this.#runWithRetries();
        total.done += result.done;
        total.failed = result.failed;
        total.errors = result.errors;
        if (result.done || result.failed) {
          this.#log(result.failed ? 'Uploading finished with errors' : 'Uploading finished successfully');
          this.#onUpdate?.(result);
        }
      }
    } catch (error) {
      this.#logError('Sync error', error);
      this.#pendingPaths.forEach((imgPath) => this.#activity.update(imgPath, 'failed', error.message));
      total.error = error.message;
    }
    this.#running = null;
    return total;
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
    console.error(`🔴 [${this.#collection.cfg.name}] ${text}:`, getErrorMessage(error));
  }

  /** Uploads that are planned but not finished */
  get #pendingPaths() {
    return this.#activity.tasks.filter(({ type, state }) => {
      return type === 'upload' && state !== 'done';
    }).map(({ imgPath }) => imgPath);
  }

  /** @returns {Promise<SyncResult>} */
  async #runWithRetries() {
    let done = 0;
    /** @type {string[]} */
    let errors = [];
    for (let attempt = 0; attempt <= UPLOAD_RETRIES; attempt++) {
      if (attempt) {
        await waitFor(2000);
      }
      let result = await this.#run(attempt === UPLOAD_RETRIES);
      done += result.done;
      errors = result.errors;
      if (!errors.length) {
        break;
      }
    }
    return {
      done,
      failed: errors.length,
      errors,
    };
  }

  /**
   * @param {boolean} isLastAttempt
   * @returns {Promise<SyncResult>}
   */
  async #run(isLastAttempt) {
    let done = 0;
    /** @type {string[]} */
    let errors = [];

    /**
     * @param {string} imgPath
     * @param {Error & { code?: string }} error
     */
    let onError = (imgPath, error) => {
      // The file can be deleted in the meantime
      if (error.code === 'ENOENT') {
        this.#activity.remove(imgPath);
        return;
      }
      this.#logError(`Error uploading image "${imgPath}"`, error);
      errors.push(`${imgPath}: ${getErrorMessage(error)}`);
      this.#activity.update(imgPath, isLastAttempt ? 'failed' : 'waiting', getErrorMessage(error));
    };
    let pendingPaths = this.#pendingPaths;

    this.#previousHashes = this.#hashes;
    this.#hashes = await getLocalHashes(this.#collection.cfg, onError);
    let { added, changed, outdated, withoutHash } = compareImages(this.#syncData.read(), this.#hashes, this.#previousHashes);
    this.#addMissingHashes(withoutHash);
    if (outdated.length) {
      this.#log(`🟡 Local files with an old version of the image: ${outdated.length}. Select them in the dashboard and press "Download remotes" to update them: ${outdated.join(', ')}`);
    }

    let imgPaths = [...added, ...changed, ...this.#findMissing()];
    this.#planUploads(imgPaths, pendingPaths);

    // Files with the same content go one after another, so the content is uploaded once
    let groups = Object.values(Object.groupBy(imgPaths, (imgPath) => this.#hashes.get(imgPath)));
    await runLimited(groups, CDN_REQUESTS_LIMIT, async (group) => {
      for (let imgPath of group) {
        try {
          this.#activity.update(imgPath, 'running');
          if (await this.#publish(imgPath)) {
            done++;
          }
          this.#activity.finish(imgPath, this.#syncData.read()[imgPath]);
        } catch (error) {
          onError(imgPath, error);
        }
      }
    });

    this.#syncData.save();
    return {
      done,
      failed: errors.length,
      errors,
    };
  }

  /** @returns {string[]} images to upload again, the others have no local file with the same content any more */
  #findMissing() {
    let images = this.#syncData.read();
    this.#missingIds.forEach((cdnId, imgPath) => {
      let sha256 = this.#hashes.get(imgPath);
      if (!sha256 || images[imgPath]?.cdnId !== cdnId || images[imgPath].sha256 !== sha256) {
        this.#missingIds.delete(imgPath);
      }
    });
    return [...this.#missingIds.keys()];
  }

  /**
   * @param {string[]} imgPaths
   * @param {string[]} pendingPaths - uploads planned before this check
   */
  #planUploads(imgPaths, pendingPaths) {
    this.#activity.add(imgPaths, 'upload');
    new Set(pendingPaths).difference(new Set(imgPaths)).forEach((imgPath) => {
      if (this.#hashes.has(imgPath)) {
        // The file has the content of its CDN copy
        this.#activity.finish(imgPath);
      } else if (!fs.existsSync(imgPath)) {
        this.#activity.remove(imgPath);
      }
    });
  }

  /** @param {string[]} imgPaths */
  #addMissingHashes(imgPaths) {
    if (!imgPaths.length && this.#syncData.isSorted) {
      return;
    }
    let hashes = this.#hashes;
    this.#syncData.update((data) => {
      imgPaths.filter((imgPath) => Object.hasOwn(data, imgPath)).forEach((imgPath) => {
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
    let missingId = this.#missingIds.get(imgPath);
    if (!isNew && !missingId && images[imgPath].sha256 === sha256) {
      return false;
    }

    let copies = Object.keys(images).filter((key) => key !== imgPath && images[key].sha256 === sha256);
    let movedFrom = isNew ? this.#findMoved(imgPath, copies) : undefined;
    let version = movedFrom ? getCurrentVersion(images[movedFrom]) : findVersion(Object.values(images), sha256, [...this.#missingIds.values()]);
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
          // With the same ID the published pages work again
          isIdUsed: (cdnId) => cdnId !== missingId && getUsedIds(Object.values(this.#syncData.read())).has(cdnId),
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
        ...withoutVersions(setVersion(image, version), [
          missingId,
        ]),
        ...fileInfo,
      };
      if (movedFrom) {
        delete data[movedFrom];
      }
    });
    this.#missingIds.delete(imgPath);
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
