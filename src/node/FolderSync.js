import fs from 'fs';
import path from 'path';
import { isVideoId } from '../iso/collectionId.js';
import { getSrcFolder } from '../iso/getSrcFolder.js';
import { runLimited } from '../iso/runLimited.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { parseSubtitlePath, SUBTITLE_TYPES } from '../iso/subtitleFiles.js';
import { Activity } from './Activity.js';
import { collectionIds, getCollection } from './CFG.js';
import { CDN_REQUESTS_LIMIT } from './cdn.js';
import { CollectionSync } from './CollectionSync.js';
import { getImgTypes } from './compareImages.js';
import { checkDir, getContentHash, getFileHash, isInsideFolder, writeFileSafely, writeStreamSafely } from './files.js';
import { getCurrentVersion, getUsedIds, getVersions, isOldVersion } from './imageVersions.js';
import { getErrorMessage } from './request.js';
import { SyncData } from './SyncData.js';
import { VideoStates } from './VideoStates.js';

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
 * @param {CollectionId} collectionIndex
 * @param {string} filePath
 * @returns {string} the path as it is written in the sync data
 */
function getImgPath(collectionIndex, filePath) {
  let { cfg } = getCollection(collectionIndex);
  if (!isInsideFolder(cfg.imgSrcFolder, filePath)) {
    throw new Error(`The path is outside of the image folder: ${filePath}`);
  }
  let imgTypes = [
    ...getImgTypes(cfg),
    ...isVideoId(collectionIndex) ? SUBTITLE_TYPES : [],
  ];
  if (!imgTypes.includes(filePath.split('.').pop().toLowerCase())) {
    throw new Error(`Supported types: ${imgTypes.join(', ')}`);
  }
  return getSrcFolder(cfg) + path.relative(cfg.imgSrcFolder, filePath).split(path.sep).join('/');
}

export class FolderSync {

  /** @type {Map<string, CollectionSync>} */
  static #syncs = new Map();

  /** @type {Map<string, VideoStates>} */
  static #videoStates = new Map();

  /** @type {((result: SyncResult, collection: Collection) => void) | undefined} */
  static #onUpdate;

  /**
   * Every caller gets the same object, because only one of them can work with a collection at a time
   * @param {CollectionId} collectionIndex
   * @returns {CollectionSync}
   */
  static #getSync(collectionIndex) {
    let id = String(collectionIndex);
    let sync = FolderSync.#syncs.get(id);
    if (!sync) {
      let collection = getCollection(collectionIndex);
      sync = new CollectionSync(collection, (result) => {
        FolderSync.#videoStates.get(id)?.watch();
        FolderSync.#onUpdate?.(result, collection);
      });
      FolderSync.#syncs.set(id, sync);
      if (collection.videoConnector) {
        FolderSync.#videoStates.set(id, new VideoStates(collection, () => FolderSync.#onUpdate?.({
          done: 0,
          failed: 0,
          errors: [],
        }, collection)));
      }
    }
    return sync;
  }

  /**
   * The state of the videos that are changed on the website of the service or processed there
   * @param {CollectionId} collectionIndex
   */
  static async updateVideos(collectionIndex) {
    let states = FolderSync.getVideoStates(collectionIndex);
    let { cfg, videoConnector } = getCollection(collectionIndex);
    let hasVideos = Object.keys(FolderSync.getImages(collectionIndex)).length > 0;
    if (!hasVideos || !(await videoConnector.getAccount(cfg, Activity.get(cfg).request)).isConnected) {
      return;
    }
    await states.refresh();
    states.watch();
  }

  /** @param {(result: SyncResult, collection: Collection) => void} [onUpdate] - also called without uploads if other local files are different */
  static startAll(onUpdate) {
    FolderSync.#onUpdate = onUpdate;
    collectionIds.forEach((id) => {
      let { cfg, videoConnector } = getCollection(id);
      fs.mkdirSync(cfg.imgSrcFolder, {
        recursive: true,
      });

      let sync = FolderSync.#getSync(id);
      /** @type {ReturnType<typeof setTimeout>} */
      let watchTimeout;

      sync.start();
      if (videoConnector) {
        FolderSync.updateVideos(id).catch((error) => {
          console.error(`🔴 [${cfg.name}] The videos are not checked:`, getErrorMessage(error));
        });
      }

      fs.watch(cfg.imgSrcFolder, {
        recursive: true,
      }, () => {
        clearTimeout(watchTimeout);
        watchTimeout = setTimeout(() => {
          sync.start();
          FolderSync.#videoStates.get(String(id))?.checkSubtitles();
        }, 1000);
      });
    });
  }

  /**
   * Uploads new and changed images of all collections once, without watching the folders
   * @returns {Promise<CollectionSyncResult[]>}
   */
  static async syncAll() {
    return Promise.all(collectionIds.map((id) => FolderSync.sync(id)));
  }

  /**
   * Uploads new and changed images of one collection
   * @param {CollectionId} [collectionIndex=0]
   * @returns {Promise<CollectionSyncResult>}
   */
  static async sync(collectionIndex = 0) {
    let result = await FolderSync.#getSync(collectionIndex).start();
    let errors = await FolderSync.#videoStates.get(String(collectionIndex))?.sendSubtitles({
      isForced: true,
    }) || [];
    return {
      ...result,
      failed: result.failed + errors.length,
      errors: [...result.errors, ...errors],
    };
  }

  /**
   * Uploads images that are missing on the CDN and have the same local file. Description and tags stay
   * @param {string[]} selection
   * @param {CollectionId} [collectionIndex=0]
   * @returns {Promise<CollectionSyncResult>}
   */
  static async uploadAgain(selection, collectionIndex = 0) {
    return FolderSync.#getSync(collectionIndex).uploadAgain(selection);
  }

  /**
   * Uploads changed videos as new ones, the old ones stay
   * @param {string[]} selection
   * @param {CollectionId} collectionIndex
   * @returns {Promise<CollectionSyncResult>}
   */
  static async uploadChanged(selection, collectionIndex) {
    return FolderSync.#getSync(collectionIndex).uploadChanged(selection);
  }

  /**
   * Uploads videos of another service to the current one, the old ones stay
   * @param {string[]} selection
   * @param {CollectionId} collectionIndex
   * @returns {Promise<CollectionSyncResult>}
   */
  static async moveVideos(selection, collectionIndex) {
    return FolderSync.#getSync(collectionIndex).move(selection);
  }

  /**
   * @param {CollectionId} collectionIndex
   * @returns {Record<string, CloudImageDescriptor['localFile']>} files that differ from the uploaded ones
   */
  static getLocalStates(collectionIndex) {
    return FolderSync.#getSync(collectionIndex).localStates;
  }

  /**
   * @param {CollectionId} collectionIndex - of videos
   * @returns {VideoStates}
   */
  static getVideoStates(collectionIndex) {
    FolderSync.#getSync(collectionIndex);
    return FolderSync.#videoStates.get(String(collectionIndex));
  }

  /** @deprecated Use startAll() */
  static start() {
    FolderSync.startAll();
  }

  /**
   * @param {CollectionId} [collectionIndex=0]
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
   * @param {CollectionId} [collectionIndex=0]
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
   * @param {CollectionId} [collectionIndex=0]
   * @returns {Promise<SyncResult>}
   */
  static async fetch(selection, collectionIndex = 0) {
    let { cfg, connector, videoConnector } = getCollection(collectionIndex);
    if (videoConnector) {
      throw new Error(`${videoConnector.name} does not give the original files back`);
    }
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
   * Deletes the images with all their versions. A CDN copy that is used by another image stays, and also videos on another service
   * @param {string[]} selection
   * @param {CollectionId} [collectionIndex=0]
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
        if (!usedIds.has(version.cdnId) && !isOnOtherService(cfg, version.cdnId)) {
          await connector.remove(version, cfg, request);
        }
      }
      [
        imgPath,
        ...FolderSync.#videoStates.get(String(collectionIndex))?.findSubtitleFiles(imgPath) || [],
      ].forEach((filePath) => fs.rmSync(filePath, {
        force: true,
      }));
      syncData.update((data) => {
        delete data[imgPath];
      });
    });
  }

  /**
   * @param {string} imgPath
   * @param {string} imgData - image data URL
   * @param {CollectionId} [collectionIndex=0]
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
   * @param {string} filePath
   * @param {CollectionId} collectionIndex
   * @param {boolean} isReplacing
   * @returns {string}
   */
  static #getNewPath(filePath, collectionIndex, isReplacing) {
    let { cfg } = getCollection(collectionIndex);
    let imgPath = getImgPath(collectionIndex, filePath);
    if (!isReplacing && (fs.existsSync(imgPath) || Object.hasOwn(SyncData.get(cfg).read(), imgPath))) {
      throw new Error(`${imgPath} is already in the collection.`);
    }
    return imgPath;
  }

  /**
   * Puts a video into the folder of videos. The user has asked for the new file, so it is uploaded also instead of an old one
   * @param {string} filePath
   * @param {import('stream').Readable} stream
   * @param {{ collectionIndex: CollectionId, isReplacing: boolean }} options
   */
  static async saveVideo(filePath, stream, { collectionIndex, isReplacing }) {
    let imgPath = FolderSync.#getNewPath(filePath, collectionIndex, isReplacing);
    await writeStreamSafely(imgPath, stream);
    Activity.get(getCollection(collectionIndex).cfg).add([
      imgPath,
    ], 'upload');
    FolderSync.uploadChanged([
      imgPath,
    ], collectionIndex);
  }

  /**
   * Puts subtitles next to their video, they are sent after that. A language has one file, so `isReplacing` deletes its files of the other types
   * @param {string} filePath
   * @param {Uint8Array} bytes
   * @param {{ collectionIndex: CollectionId, isReplacing: boolean }} options
   */
  static saveSubtitles(filePath, bytes, { collectionIndex, isReplacing }) {
    let name = parseSubtitlePath(filePath);
    if (!name) {
      throw new Error(`The name of ${filePath} has no language. It has to be like pump-tour.en.vtt`);
    }
    let newPath = FolderSync.#getNewPath(filePath, collectionIndex, isReplacing);
    writeFileSafely(newPath, bytes);
    if (isReplacing) {
      SUBTITLE_TYPES.filter((type) => type !== name.type).forEach((type) => {
        fs.rmSync(`${newPath.slice(0, -type.length)}${type}`, {
          force: true,
        });
      });
    }
  }

  /**
   * Puts a file into the image folder, it is uploaded after that
   * @param {string} filePath
   * @param {Uint8Array} bytes
   * @param {{ collectionIndex?: CollectionId, isReplacing?: boolean }} [options] - an existing image is replaced only with `isReplacing`
   */
  static saveFile(filePath, bytes, { collectionIndex = 0, isReplacing = false } = {}) {
    let imgPath = FolderSync.#getNewPath(filePath, collectionIndex, isReplacing);
    writeFileSafely(imgPath, bytes);
    Activity.get(getCollection(collectionIndex).cfg).add([
      imgPath,
    ], 'upload');
  }

  /**
   * @param {string} filePath
   * @param {CollectionId} [collectionIndex=0]
   * @returns {string} empty if the collection has no such local file
   */
  static findFile(filePath, collectionIndex = 0) {
    let { cfg } = getCollection(collectionIndex);
    let imgPath = getImgPath(collectionIndex, filePath);
    // A link can lead out of the folder
    let isAvailable = fs.existsSync(imgPath) && isInsideFolder(fs.realpathSync(cfg.imgSrcFolder), fs.realpathSync(imgPath));
    return isAvailable ? imgPath : '';
  }

  /**
   * Repeats failed work
   * @param {string[]} selection
   * @param {CollectionId} [collectionIndex=0]
   */
  static async retry(selection, collectionIndex = 0) {
    let activity = Activity.get(getCollection(collectionIndex).cfg);
    let uploads = activity.getFailed(selection, 'upload');
    let downloads = activity.getFailed(selection, 'download');
    let deletions = activity.getFailed(selection, 'delete');
    let processed = activity.getFailed(selection, 'process');
    // Only the work that is still needed comes back
    [...downloads, ...deletions, ...processed].forEach((imgPath) => activity.remove(imgPath));
    await Promise.all([
      uploads.length && FolderSync.#getSync(collectionIndex).start(),
      downloads.length && FolderSync.fetch(downloads, collectionIndex),
      FolderSync.remove(deletions, collectionIndex),
      processed.length && FolderSync.updateVideos(collectionIndex),
    ]);
  }

  /**
   * Deletes local files that can not be uploaded. An image that is already in the collection stays there with its CDN copy
   * @param {string[]} selection
   * @param {CollectionId} [collectionIndex=0]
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
