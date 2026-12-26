import { getPreviewUrl } from '../iso/getImgUrl.js';
import { runLimited } from '../iso/runLimited.js';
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
 * Compares the sync data with local files and the CDN, does not change anything
 * @param {Collection} collection
 * @param {{ isOffline?: boolean, onProgress?: (done: number, total: number) => void }} [options]
 * @returns {Promise<CollectionReport>}
 */
export async function checkCollection({ cfg }, { isOffline = false, onProgress = () => {} } = {}) {
  /** @type {CollectionReport} */
  let report = {
    name: cfg.name,
    imagesCount: 0,
    withoutLocalFile: 0,
    notUploaded: [],
    outdated: [],
    missingOnCdn: [],
    canUploadAgain: [],
    notChecked: {},
  };

  /** @param {string} reason */
  let addNotChecked = (reason) => {
    report.notChecked[reason] = (report.notChecked[reason] || 0) + 1;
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
  report.notUploaded = [...added, ...changed];
  report.outdated = outdated;

  if (!isOffline) {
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
          report.missingOnCdn.push(imgPath);
        }
      } catch (error) {
        errorsCount++;
        lastReason = `the CDN request failed: ${getErrorMessage(error)}`;
        addNotChecked(lastReason);
      }
    });
    report.missingOnCdn.sort();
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
