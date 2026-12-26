import fs from 'fs';
import path from 'path';
import { getSrcFolder } from '../iso/getSrcFolder.js';
import { runLimited } from '../iso/runLimited.js';
import { Activity } from './Activity.js';
import { configs, connectors, getCollection } from './CFG.js';
import { CDN_REQUESTS_LIMIT } from './cdn.js';
import { CollectionSync } from './CollectionSync.js';
import { getImgTypes } from './compareImages.js';
import { checkDir, getContentHash, getFileHash, isInsideFolder, writeFileSafely } from './files.js';
import { getCurrentVersion, getUsedIds, getVersions, isOldVersion } from './imageVersions.js';
import { getErrorMessage } from './request.js';
import { SyncData } from './SyncData.js';

export { checkDir };

const ERROR_TEXTS = {
  download: 'Error fetching image',
  delete: 'Error deleting image',
};

/**
 * Runs an action for several images, an error of one image does not stop the others
 * @param {CITConfig} cfg
 * @param {string[]} imgPaths
 * @param {keyof typeof ERROR_TEXTS} type
 * @param {(imgPath: string, request: CdnRequest) => Promise<void>} action
 * @returns {Promise<SyncResult>}
 */
async function processImages(cfg, imgPaths, type, action) {
  let activity = Activity.get(cfg);
  /** @type {string[]} */
  let errors = [];
  activity.add(imgPaths, type);
  await runLimited(imgPaths, CDN_REQUESTS_LIMIT, async (imgPath) => {
    try {
      activity.update(imgPath, 'running');
      await action(imgPath, activity.request);
      activity.finish(imgPath, type === 'delete' ? null : undefined);
    } catch (error) {
      let message = getErrorMessage(error);
      console.error(`🔴 [${cfg.name}] ${ERROR_TEXTS[type]} "${imgPath}":`, message);
      errors.push(`${imgPath}: ${message}`);
      activity.update(imgPath, 'failed', message);
    }
  });
  SyncData.get(cfg).save();
  return {
    done: imgPaths.length - errors.length,
    failed: errors.length,
    errors,
  };
}

/**
 * @param {CITConfig} cfg
 * @param {string} filePath
 * @returns {string} the path as it is written in the sync data
 */
function getImgPath(cfg, filePath) {
  if (!isInsideFolder(cfg.imgSrcFolder, filePath)) {
    throw new Error(`The path is outside of the image folder: ${filePath}`);
  }
  let imgTypes = getImgTypes(cfg);
  if (!imgTypes.includes(filePath.split('.').pop().toLowerCase())) {
    throw new Error(`Supported image types: ${imgTypes.join(', ')}`);
  }
  return getSrcFolder(cfg) + path.relative(cfg.imgSrcFolder, filePath).split(path.sep).join('/');
}

export class FolderSync {

  /** @type {CollectionSync[]} */
  static #syncs = [];

  /**
   * Every caller gets the same objects, because only one of them can work with a collection at a time
   * @param {(result: SyncResult) => void} [onUpdate]
   * @returns {CollectionSync[]}
   */
  static #getSyncs(onUpdate) {
    if (!FolderSync.#syncs.length) {
      FolderSync.#syncs = configs.map((cfg, i) => new CollectionSync({
        cfg,
        connector: connectors[i],
      }, onUpdate));
    }
    return FolderSync.#syncs;
  }

  /** @param {(result: SyncResult) => void} [onUpdate] */
  static startAll(onUpdate) {
    let syncs = FolderSync.#getSyncs(onUpdate);
    configs.forEach((cfg, i) => {
      fs.mkdirSync(cfg.imgSrcFolder, {
        recursive: true,
      });

      let sync = syncs[i];
      /** @type {ReturnType<typeof setTimeout>} */
      let watchTimeout;

      sync.start();

      fs.watch(cfg.imgSrcFolder, {
        recursive: true,
      }, () => {
        clearTimeout(watchTimeout);
        watchTimeout = setTimeout(() => sync.start(), 1000);
      });
    });
  }

  /**
   * Uploads new and changed images of all collections once, without watching the folders
   * @returns {Promise<CollectionSyncResult[]>}
   */
  static async syncAll() {
    return Promise.all(FolderSync.#getSyncs().map((sync) => sync.start()));
  }

  /**
   * Uploads new and changed images of one collection
   * @param {number} [collectionIndex=0]
   * @returns {Promise<CollectionSyncResult>}
   */
  static async sync(collectionIndex = 0) {
    return FolderSync.#getSyncs()[collectionIndex].start();
  }

  /**
   * Uploads images that are missing on the CDN and have the same local file. Description and tags stay
   * @param {string[]} selection
   * @param {number} [collectionIndex=0]
   * @returns {Promise<CollectionSyncResult>}
   */
  static async uploadAgain(selection, collectionIndex = 0) {
    return FolderSync.#getSyncs()[collectionIndex].uploadAgain(selection);
  }

  /** @deprecated Use startAll() */
  static start() {
    FolderSync.startAll();
  }

  /**
   * @param {number} [collectionIndex=0]
   * @returns {Readonly<Object<string, CloudImageDescriptor>>}
   */
  static getImages(collectionIndex = 0) {
    return SyncData.get(getCollection(collectionIndex).cfg).read();
  }

  /**
   * @param {string} syncDataPath
   * @param {Object<string, CloudImageDescriptor>} imgCloudData 
   * @returns {Promise<void>}
   */
  static async writeSyncData(syncDataPath, imgCloudData) {
    writeFileSafely(syncDataPath, JSON.stringify(imgCloudData, null, 2));
  }

  /**
   * @param {Object<string, Partial<CloudImageDescriptor>>} update
   * @param {number} [collectionIndex=0]
   */
  static edit(update, collectionIndex = 0) {
    let syncData = SyncData.get(getCollection(collectionIndex).cfg);
    let images = syncData.read();
    if (!Object.keys(update).some((imgPath) => Object.hasOwn(images, imgPath))) {
      return;
    }
    syncData.update((data) => {
      Object.keys(update).forEach((imgPath) => {
        if (Object.hasOwn(data, imgPath)) {
          Object.assign(data[imgPath], update[imgPath]);
        }
      });
    });
    syncData.save();
  }

  /**
   * Downloads images that have no local file or an old version of it
   * @param {string[]} selection
   * @param {number} [collectionIndex=0]
   * @returns {Promise<SyncResult>}
   */
  static async fetch(selection, collectionIndex = 0) {
    let { cfg, connector } = getCollection(collectionIndex);
    let syncData = SyncData.get(cfg);
    let images = syncData.read();
    /** @type {Map<string, CdnImageVersion>} */
    let versions = new Map();
    for (let imgPath of new Set(selection)) {
      if (!Object.hasOwn(images, imgPath)) {
        continue;
      }
      let version = getCurrentVersion(images[imgPath]);
      if (!fs.existsSync(imgPath) || isOldVersion(images[imgPath], await getFileHash(imgPath))) {
        versions.set(imgPath, version);
      }
    }

    return processImages(cfg, [...versions.keys()], 'download', async (imgPath, request) => {
      let imgBytes = Buffer.from(await connector.fetchBlob(versions.get(imgPath), cfg, request));
      let sha256 = getContentHash(imgBytes);
      let image = syncData.read()[imgPath];
      if (!image) {
        // Deleted during the download
        return;
      }
      if (image.sha256 !== sha256) {
        // Before the file appears, otherwise it is taken for a changed image
        syncData.update((data) => {
          if (Object.hasOwn(data, imgPath)) {
            data[imgPath].sha256 = sha256;
          }
        });
      }
      writeFileSafely(imgPath, imgBytes);
    });
  }

  /**
   * Deletes the images with all their versions. A CDN copy that is used by another image stays
   * @param {string[]} selection
   * @param {number} [collectionIndex=0]
   * @returns {Promise<SyncResult>}
   */
  static async remove(selection, collectionIndex = 0) {
    let { cfg, connector } = getCollection(collectionIndex);
    let syncData = SyncData.get(cfg);
    let images = syncData.read();
    let versions = new Map([...new Set(selection)].filter((imgPath) => {
      return Object.hasOwn(images, imgPath);
    }).map((imgPath) => [imgPath, getVersions(images[imgPath])]));
    let usedIds = getUsedIds(Object.keys(images).filter((imgPath) => {
      return !versions.has(imgPath);
    }).map((imgPath) => images[imgPath]));

    return processImages(cfg, [...versions.keys()], 'delete', async (imgPath, request) => {
      for (let version of versions.get(imgPath)) {
        if (!usedIds.has(version.cdnId)) {
          await connector.remove(version, cfg, request);
        }
      }
      fs.rmSync(imgPath, {
        force: true,
      });
      syncData.update((data) => {
        delete data[imgPath];
      });
    });
  }

  /**
   * @param {string} imgPath
   * @param {string} imgData - image data URL
   * @param {number} [collectionIndex=0]
   */
  static async saveImage(imgPath, imgData, collectionIndex = 0) {
    if (!imgData?.startsWith('data:image/')) {
      throw new Error('Only images can be saved');
    }
    FolderSync.saveFile(imgPath, Buffer.from(await (await fetch(imgData)).arrayBuffer()), {
      collectionIndex,
    });
  }

  /**
   * Puts a file into the image folder, it is uploaded after that
   * @param {string} filePath
   * @param {Uint8Array} bytes
   * @param {{ collectionIndex?: number, isReplacing?: boolean }} [options] - an existing image is replaced only with `isReplacing`
   */
  static saveFile(filePath, bytes, { collectionIndex = 0, isReplacing = false } = {}) {
    let { cfg } = getCollection(collectionIndex);
    let imgPath = getImgPath(cfg, filePath);
    if (!isReplacing && (fs.existsSync(imgPath) || Object.hasOwn(SyncData.get(cfg).read(), imgPath))) {
      throw new Error(`${imgPath} is already in the collection.`);
    }
    writeFileSafely(imgPath, bytes);
    Activity.get(cfg).add([
      imgPath,
    ], 'upload');
  }

  /**
   * @param {string} filePath
   * @param {number} [collectionIndex=0]
   * @returns {Uint8Array | null} content of a local image
   */
  static readFile(filePath, collectionIndex = 0) {
    let { cfg } = getCollection(collectionIndex);
    let imgPath = getImgPath(cfg, filePath);
    // A link can lead out of the folder
    let isAvailable = fs.existsSync(imgPath) && isInsideFolder(fs.realpathSync(cfg.imgSrcFolder), fs.realpathSync(imgPath));
    return isAvailable ? fs.readFileSync(imgPath) : null;
  }

  /**
   * Repeats failed work
   * @param {string[]} selection
   * @param {number} [collectionIndex=0]
   */
  static async retry(selection, collectionIndex = 0) {
    let activity = Activity.get(getCollection(collectionIndex).cfg);
    let uploads = activity.getFailed(selection, 'upload');
    let downloads = activity.getFailed(selection, 'download');
    let deletions = activity.getFailed(selection, 'delete');
    // Only the work that is still needed comes back
    [...downloads, ...deletions].forEach((imgPath) => activity.remove(imgPath));
    await Promise.all([
      uploads.length && FolderSync.#getSyncs()[collectionIndex].start(),
      FolderSync.fetch(downloads, collectionIndex),
      FolderSync.remove(deletions, collectionIndex),
    ]);
  }

  /**
   * Deletes local files that can not be uploaded. An image that is already in the collection stays there with its CDN copy
   * @param {string[]} selection
   * @param {number} [collectionIndex=0]
   */
  static discard(selection, collectionIndex = 0) {
    let activity = Activity.get(getCollection(collectionIndex).cfg);
    activity.getFailed(selection, 'upload').forEach((imgPath) => {
      fs.rmSync(imgPath, {
        force: true,
      });
      activity.remove(imgPath);
    });
  }

}

export default FolderSync;
