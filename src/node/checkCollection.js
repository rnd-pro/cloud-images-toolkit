import { getPreviewUrl } from '../iso/getImgUrl.js';
import { runLimited } from '../iso/runLimited.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { Activity } from './Activity.js';
import { compareImages, getLocalHashes } from './compareImages.js';
import { getErrorMessage, request } from './request.js';
import { SyncData } from './SyncData.js';

/** These requests are light, and there can be thousands of them */
const REQUESTS_LIMIT = 16;
const MISSING_STATUSES = [404, 410];

/** After this number of errors without a single answer the other images are not checked */
const MAX_ERRORS = REQUESTS_LIMIT * 2;

const PROGRESS_DELAY = 200;

/**
 * @param {(done: number, total: number) => void} onProgress
 * @param {number} total
 * @returns {() => void} adds one checked image
 */
function createCounter(onProgress, total) {
  let done = 0;
  let sentTime = 0;
  return () => {
    done++;
    if (Date.now() - sentTime >= PROGRESS_DELAY) {
      sentTime = Date.now();
      onProgress(done, total);
    }
  };
}

/**
 * @typedef {Object} MissingOptions
 * @property {(reason: string, count?: number) => void} addNotChecked
 * @property {(done: number, total: number) => void} onProgress
 */

/**
 * @param {Collection} collection
 * @param {Readonly<Record<string, CloudImageDescriptor>>} images
 * @param {MissingOptions} options
 * @returns {Promise<string[]>} images that are not on the CDN
 */
async function findMissingImages({ cfg }, images, { addNotChecked, onProgress }) {
  /** @type {string[]} */
  let missing = [];
  let imgPaths = Object.keys(images);
  let count = createCounter(onProgress, imgPaths.length);
  let isAnswering = false;
  let errorsCount = 0;
  let lastReason = '';
  await runLimited(imgPaths, REQUESTS_LIMIT, async (imgPath) => {
    count();
    if (!isAnswering && errorsCount >= MAX_ERRORS) {
      addNotChecked(lastReason);
      return;
    }
    try {
      let response = await request(getPreviewUrl(cfg, images[imgPath].cdnId), {
        method: 'HEAD',
      }, MISSING_STATUSES);
      isAnswering = true;
      if (!response.ok) {
        missing.push(imgPath);
      }
    } catch (error) {
      errorsCount++;
      lastReason = `the CDN request failed: ${getErrorMessage(error)}`;
      addNotChecked(lastReason);
    }
  });
  return missing;
}

/**
 * The service answers for many videos at once
 * @param {Collection} collection
 * @param {Readonly<Record<string, CloudImageDescriptor>>} videos
 * @param {MissingOptions} options
 * @returns {Promise<string[]>} videos that the service does not have
 */
async function findMissingVideos({ cfg, videoConnector }, videos, { addNotChecked }) {
  let imgPaths = Object.keys(videos).filter((imgPath) => !isOnOtherService(cfg, videos[imgPath].cdnId));
  if (!imgPaths.length) {
    return [];
  }
  let cdnRequest = Activity.get(cfg).request;
  try {
    let { isConnected, error } = await videoConnector.getAccount(cfg, cdnRequest);
    if (!isConnected) {
      throw new Error(error || `${videoConnector.name} is not connected`);
    }
    let infos = await videoConnector.getInfo([...new Set(imgPaths.map((imgPath) => videos[imgPath].cdnId))], cfg, cdnRequest, false);
    return imgPaths.filter((imgPath) => !Object.hasOwn(infos, videos[imgPath].cdnId));
  } catch (error) {
    addNotChecked(getErrorMessage(error), imgPaths.length);
    return [];
  }
}

/**
 * Compares the sync data with local files and the CDN or the video service, does not change anything
 * @param {Collection} collection
 * @param {Object} [options]
 * @param {boolean} [options.isOffline]
 * @param {string[]} [options.onlyPaths] - the CDN is asked only for these images
 * @param {(done: number, total: number) => void} [options.onProgress]
 * @returns {Promise<CollectionReport>}
 */
export async function checkCollection(collection, { isOffline = false, onlyPaths, onProgress = () => {} } = {}) {
  let { cfg, videoConnector } = collection;
  /** @type {CollectionReport} */
  let report = {
    name: cfg.name,
    ...(videoConnector && {
      service: videoConnector.name,
    }),
    imagesCount: 0,
    withoutLocalFile: 0,
    notUploaded: [],
    changed: [],
    notMoved: [],
    outdated: [],
    missingOnCdn: [],
    canUploadAgain: [],
    notChecked: {},
  };

  let addNotChecked = (/** @type {string} */ reason, count = 1) => {
    report.notChecked[reason] = (report.notChecked[reason] || 0) + count;
  };

  let images;
  try {
    images = SyncData.get(cfg).read();
  } catch (error) {
    report.error = error.message;
    return report;
  }

  let hashes = await getLocalHashes(cfg, (imgPath, error) => addNotChecked(`${imgPath}: ${error.message}`));
  let { added, changed, outdated, withoutHash } = compareImages(images, hashes);
  let imgPaths = Object.keys(images);
  report.imagesCount = imgPaths.length;
  report.withoutLocalFile = imgPaths.filter((imgPath) => !hashes.has(imgPath)).length;
  report.notUploaded = videoConnector ? added : [...added, ...changed];
  report.changed = videoConnector ? changed : [];
  report.notMoved = imgPaths.filter((imgPath) => isOnOtherService(cfg, images[imgPath].cdnId));
  report.outdated = outdated;

  if (!isOffline) {
    let findMissing = videoConnector ? findMissingVideos : findMissingImages;
    let checked = onlyPaths ? Object.fromEntries(onlyPaths.map((imgPath) => [imgPath, images[imgPath]])) : images;
    report.missingOnCdn = (await findMissing(collection, checked, {
      addNotChecked,
      onProgress,
    })).sort();
    let sameFiles = new Set(withoutHash);
    report.canUploadAgain = report.missingOnCdn.filter((imgPath) => {
      return hashes.has(imgPath) && images[imgPath].sha256 === hashes.get(imgPath) || sameFiles.has(imgPath);
    });
  }
  return report;
}

/**
 * @param {CollectionReport} report
 * @returns {boolean}
 */
export function hasProblems({ error, notUploaded, missingOnCdn, notChecked }) {
  return !!error || !!notUploaded.length || !!missingOnCdn.length || !!Object.keys(notChecked).length;
}
