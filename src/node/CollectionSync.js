import fs from 'fs';
import path from 'path';
import { runLimited } from '../iso/runLimited.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { Activity } from './Activity.js';
import { compareImages, getLocalHashes } from './compareImages.js';
import { IMAGE_FILES } from './imageFiles.js';
import { findVersion, getCurrentVersion, getUsedIds, getVersions, setVersion, withoutVersions } from './imageVersions.js';
import { getErrorMessage, waitFor } from './request.js';
import { SyncData } from './SyncData.js';
import { VIDEO_FILES } from './videoFiles.js';

const UPLOAD_RETRIES = 3;

/**
 * @param {string} firstPath
 * @param {string} secondPath
 * @returns {boolean} true if only the case of letters or their Unicode form is different
 */
function isSameName(firstPath, secondPath) {
  return firstPath.normalize().toLowerCase() === secondPath.normalize().toLowerCase();
}

/**
 * Uploads new and changed images of one collection and follows moved files. Files are compared by their content.
 * The videos of a collection have the same data, so "image" means a video for them
 */
export class CollectionSync {

  /** @type {Collection} */
  #collection;
  /** @type {SyncData} */
  #syncData;
  /** @type {Activity} */
  #activity;
  /** @type {((result: SyncResult, collection: Collection) => void) | undefined} */
  #onUpdate;
  /** @type {FileKind} */
  #files;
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
  /**
   * Changed files that the user wants to upload, for the kinds that ask about it
   * @type {Set<string>}
   */
  #confirmedPaths = new Set();
  /**
   * Videos that go to the current service from another one
   * @type {Set<string>}
   */
  #movedPaths = new Set();
  #localStates = '{}';
  #isQueued = false;
  /** @type {Promise<CollectionSyncResult> | null} */
  #running = null;

  /**
   * @param {Collection} collection
   * @param {(result: SyncResult, collection: Collection) => void} [onUpdate] - also called without uploads if other local files are different
   */
  constructor(collection, onUpdate) {
    this.#collection = collection;
    this.#syncData = SyncData.get(collection.cfg);
    this.#activity = Activity.get(collection.cfg);
    this.#onUpdate = onUpdate;
    this.#files = collection.videoConnector ? VIDEO_FILES : IMAGE_FILES;
  }

  /**
   * Only one run works at a time: parallel runs upload the same image twice.
   * A call during a run starts one more run after it
   * @returns {Promise<CollectionSyncResult>} the result of all these runs, an error does not reject it
   */
  start() {
    this.#isQueued = true;
    if (this.#running && this.#files.isChangeConfirmed) {
      this.#showNews().catch((error) => this.#logError('The folder is not checked', error));
    }
    this.#running ??= this.#runQueue();
    return this.#running;
  }

  /** A large file is uploaded for a long time. The files that are added or changed in the meantime are shown before the next run */
  async #showNews() {
    let hashes = await getLocalHashes(this.#collection.cfg, () => {});
    if (!this.#running) {
      return;
    }
    let { added, changed, outdated } = compareImages(this.#syncData.read(), hashes, this.#hashes);
    let known = new Set(this.#pendingPaths);
    this.#activity.add(added.filter((imgPath) => !known.has(imgPath)), 'upload');
    this.#updateLocalStates(changed, outdated, hashes);
  }

  /** For changes before the end of a run */
  #showChanges() {
    this.#onUpdate?.({
      done: 0,
      failed: 0,
      errors: [],
    }, this.#collection);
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

  /**
   * Uploads changed files that wait for the user
   * @param {string[]} imgPaths
   * @returns {Promise<CollectionSyncResult>}
   */
  uploadChanged(imgPaths) {
    imgPaths.forEach((imgPath) => this.#confirmedPaths.add(imgPath));
    return this.start();
  }

  /**
   * Uploads videos of another service to the current one. The old videos stay there and in the list of old versions
   * @param {string[]} imgPaths
   * @returns {Promise<CollectionSyncResult>}
   */
  move(imgPaths) {
    imgPaths.forEach((imgPath) => this.#movedPaths.add(imgPath));
    return this.start();
  }

  /** @returns {Record<string, CloudImageDescriptor['localFile']>} files that differ from the uploaded ones, by the last check */
  get localStates() {
    return JSON.parse(this.#localStates);
  }

  /** @returns {Promise<CollectionSyncResult>} */
  async #runQueue() {
    /** @type {CollectionSyncResult} */
    let total = {
      name: this.#collection.cfg.name,
      ...(this.#collection.videoConnector && {
        isVideo: true,
      }),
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
          this.#onUpdate?.(result, this.#collection);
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
      if (!result.canRetry) {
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
   * @returns {Promise<SyncResult & { canRetry: boolean }>}
   */
  async #run(isLastAttempt) {
    let done = 0;
    let canRetry = false;
    /** @type {string[]} */
    let errors = [];

    /**
     * @param {string} imgPath
     * @param {Error & { code?: string, isFinal?: boolean }} error
     */
    let onError = (imgPath, error) => {
      // The file can be deleted in the meantime
      if (error.code === 'ENOENT') {
        this.#activity.remove(imgPath);
        return;
      }
      this.#logError(`Error uploading "${imgPath}"`, error);
      errors.push(`${imgPath}: ${getErrorMessage(error)}`);
      canRetry ||= !error.isFinal;
      this.#activity.update(imgPath, isLastAttempt || error.isFinal ? 'failed' : 'waiting', getErrorMessage(error));
    };
    let pendingPaths = this.#pendingPaths;

    this.#previousHashes = this.#hashes;
    this.#hashes = await getLocalHashes(this.#collection.cfg, onError);
    let { added, changed, outdated, withoutHash } = compareImages(this.#syncData.read(), this.#hashes, this.#previousHashes);
    this.#addMissingHashes(withoutHash);
    let isAsking = this.#files.isChangeConfirmed;
    let confirmed = isAsking ? changed.filter((imgPath) => this.#confirmedPaths.has(imgPath)) : changed;
    let updateLocalStates = () => this.#updateLocalStates(changed.filter((imgPath) => {
      return this.#syncData.read()[imgPath]?.sha256 !== this.#hashes.get(imgPath);
    }), outdated);
    if (isAsking) {
      updateLocalStates();
    } else if (outdated.length) {
      this.#log(`🟡 Local files with an old version of the image: ${outdated.length}. Select them in the dashboard and press "Download remotes" to update them: ${outdated.join(', ')}`);
    }

    let imgPaths = [...new Set([...added, ...confirmed, ...this.#findMissing(), ...this.#findMoving(outdated)])];
    this.#planUploads(imgPaths, pendingPaths);

    // Files with the same content go one after another, so the content is uploaded once
    let groups = Object.values(Object.groupBy(imgPaths, (imgPath) => this.#hashes.get(imgPath)));
    await runLimited(groups, this.#files.uploadsLimit, async (group) => {
      for (let imgPath of group) {
        try {
          this.#activity.update(imgPath, 'running');
          if (await this.#publish(imgPath)) {
            done++;
          }
          this.#activity.finish(imgPath, this.#syncData.read()[imgPath]);
          if (isAsking) {
            // The next one can take an hour
            updateLocalStates();
            this.#showChanges();
          }
        } catch (error) {
          onError(imgPath, error);
        }
      }
    });

    this.#syncData.save();
    if (isAsking) {
      updateLocalStates();
    }
    return {
      done,
      failed: errors.length,
      errors,
      canRetry,
    };
  }

  /**
   * @param {string[]} changed
   * @param {string[]} outdated
   * @param {Map<string, string>} [hashes]
   */
  #updateLocalStates(changed, outdated, hashes = this.#hashes) {
    let imgPaths = Object.keys(this.#syncData.read());
    let newStates = JSON.stringify({
      ...Object.fromEntries(imgPaths.filter((imgPath) => !hashes.has(imgPath)).map((imgPath) => [imgPath, 'none'])),
      ...Object.fromEntries(changed.map((imgPath) => [imgPath, 'changed'])),
      ...Object.fromEntries(outdated.map((imgPath) => [imgPath, 'old'])),
    });
    if (newStates !== this.#localStates) {
      this.#localStates = newStates;
      this.#showChanges();
    }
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
   * @param {CdnImageVersion} version
   * @returns {boolean}
   */
  #isOnOtherService = (version) => isOnOtherService(this.#collection.cfg, version);

  /**
   * @param {string[]} outdated - an old file does not replace the new video
   * @returns {string[]}
   */
  #findMoving(outdated) {
    let images = this.#syncData.read();
    this.#movedPaths.forEach((imgPath) => {
      if (!this.#hashes.has(imgPath) || outdated.includes(imgPath) || !images[imgPath] || !this.#isOnOtherService(images[imgPath])) {
        this.#movedPaths.delete(imgPath);
      }
    });
    return [...this.#movedPaths];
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
    let { sha256, info, upload } = await this.#files.open(this.#collection, imgPath);
    let images = this.#syncData.read();
    let isNew = !Object.hasOwn(images, imgPath);
    let missingId = this.#missingIds.get(imgPath);
    if (!isNew && !missingId && !this.#movedPaths.has(imgPath) && images[imgPath].sha256 === sha256) {
      return false;
    }

    let copies = Object.keys(images).filter((key) => key !== imgPath && images[key].sha256 === sha256);
    let movedFrom = isNew ? this.#findMoved(imgPath, copies) : undefined;
    let version = movedFrom ? getCurrentVersion(images[movedFrom]) : findVersion(Object.values(images), sha256, [
      ...this.#missingIds.values(),
      ...Object.values(images).flatMap(getVersions).filter(this.#isOnOtherService).map(({ cdnId }) => cdnId),
    ]);
    if (movedFrom) {
      this.#log(`Image moved: ${movedFrom} to ${imgPath}`);
    } else if (version) {
      this.#log(`Already uploaded with the same content: ${imgPath}`);
      version = {
        ...this.#files.copyInfo,
        ...version,
      };
    } else {
      this.#log(`Uploading: ${imgPath}`);
      version = await upload({
        image: images[imgPath],
        // With the same ID the published pages work again
        isIdUsed: (cdnId) => cdnId !== missingId && getUsedIds(Object.values(this.#syncData.read())).has(cdnId),
      });
    }

    this.#syncData.update((data) => {
      let { alt = '', tags = [] } = data[copies[0]] || {};
      let image = data[imgPath] || data[movedFrom] || /** @type {CloudImageDescriptor} */ ({
        ...version,
        ...info,
        alt,
        tags,
      });
      data[imgPath] = {
        ...withoutVersions(setVersion(image, version), [
          missingId,
        ]),
        ...info,
      };
      if (movedFrom) {
        delete data[movedFrom];
      }
    });
    this.#missingIds.delete(imgPath);
    this.#confirmedPaths.delete(imgPath);
    this.#movedPaths.delete(imgPath);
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
