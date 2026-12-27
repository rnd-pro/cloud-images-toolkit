import { isCoverWaiting } from '../iso/isCoverWaiting.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { Activity } from './Activity.js';
import { getUsedIds } from './imageVersions.js';
import { getErrorMessage } from './request.js';
import { SyncData } from './SyncData.js';
import { readVersion } from './versionActions.js';

/**
 * @param {Collection} images
 * @param {string} cdnId
 * @returns {Promise<Uint8Array>}
 */
async function readCover(images, cdnId) {
  let data = SyncData.get(images.cfg).read();
  let imgPath = Object.keys(data).find((path) => getUsedIds([
    data[path],
  ]).has(cdnId));
  if (!imgPath) {
    throw Object.assign(new Error('The image of the cover is not in the collection any more'), {
      isRefused: true,
    });
  }
  return readVersion(images, {
    imgPath,
    cdnId,
  });
}

/** Sends the covers of one collection to the video service, one after another, so the last chosen one wins */
export class VideoCovers {

  /** @type {Collection} */
  #collection;
  /** @type {SyncData} */
  #syncData;
  /** @type {() => void} */
  #onChange;
  /** @type {Promise<boolean>} */
  #queue = Promise.resolve(true);

  /**
   * @param {Collection} collection
   * @param {() => void} onChange
   */
  constructor(collection, onChange) {
    this.#collection = collection;
    this.#onChange = onChange;
    this.#syncData = SyncData.get(collection.cfg);
  }

  /**
   * Sends the waiting covers of the videos that are processed
   * @returns {Promise<boolean>} false if some of them have to be sent again later
   */
  send() {
    this.#queue = this.#queue.catch(() => true).then(() => this.#sendAll());
    return this.#queue;
  }

  async #sendAll() {
    let videos = this.#syncData.read();
    let areDone = true;
    for (let path of Object.keys(videos).filter((key) => isCoverWaiting(videos[key]) && !isOnOtherService(this.#collection.cfg, videos[key].cdnId))) {
      areDone = await this.#sendOne(path) && areDone;
    }
    return areDone;
  }

  /**
   * @param {string} path
   * @returns {Promise<boolean>}
   */
  async #sendOne(path) {
    let video = this.#syncData.read()[path];
    if (!video || video.state || !isCoverWaiting(video)) {
      return true;
    }
    let { cdnId, cover, duration } = video;
    let { cfg, images, videoConnector } = this.#collection;
    /** @type {(Error & { isFinal?: boolean, isRefused?: boolean }) | null} */
    let error = null;
    try {
      await videoConnector.setCover(cdnId, {
        readImage: () => readCover(images, cover.cdnId),
        time: cover.time,
        duration,
      }, cfg, Activity.get(cfg).request);
    } catch (reason) {
      error = reason;
      console.error(`🔴 [${cfg.name}] The cover of "${path}" is not changed:`, getErrorMessage(error));
    }
    this.#save(path, cdnId, {
      cdnId: cover.cdnId,
      // The same moment of a new video can be another frame
      ...(!cover.videoId && cover.time !== undefined && {
        time: cover.time,
      }),
      // After a new sign-in or on another day it can work
      ...((!error || error.isRefused) && {
        videoId: cdnId,
      }),
      ...(error && {
        error: getErrorMessage(error),
      }),
    });
    return !error || Boolean(error.isRefused || error.isFinal);
  }

  /**
   * @param {string} path
   * @param {string} cdnId - of the video that has got the cover
   * @param {VideoCover} cover
   */
  #save(path, cdnId, cover) {
    let isCurrent = (/** @type {CloudImageDescriptor | undefined} */ video) => {
      return video?.cdnId === cdnId && video.cover?.cdnId === cover.cdnId;
    };
    let video = this.#syncData.read()[path];
    if (!isCurrent(video) || JSON.stringify(video.cover) === JSON.stringify(cover)) {
      return;
    }
    this.#syncData.update((data) => {
      if (isCurrent(data[path])) {
        data[path].cover = cover;
      }
    });
    this.#syncData.save();
    this.#onChange();
  }

}

export default VideoCovers;
