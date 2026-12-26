import { getPreviewUrl } from '../iso/getImgUrl.js';
import { runLimited } from '../iso/runLimited.js';
import { compareImages, getLocalHashes } from './compareImages.js';
import { getErrorMessage, request } from './request.js';
import { SyncData } from './SyncData.js';

/** These requests are light, and there can be thousands of them */
const REQUESTS_LIMIT = 16;
const MISSING_STATUSES = [404, 410];

/**
 * Compares the sync data with local files and the CDN, does not change anything
 * @param {Collection} collection
 * @param {{ isOffline?: boolean }} [options]
 * @returns {Promise<CollectionReport>}
 */
export async function checkCollection({ cfg }, { isOffline = false } = {}) {
  /** @type {CollectionReport} */
  let report = {
    name: cfg.name,
    imagesCount: 0,
    withoutLocalFile: 0,
    notUploaded: [],
    outdated: [],
    missingOnCdn: [],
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
  let { added, changed, outdated } = compareImages(images, hashes);
  let imgPaths = Object.keys(images);
  report.imagesCount = imgPaths.length;
  report.withoutLocalFile = imgPaths.filter((imgPath) => !hashes.has(imgPath)).length;
  report.notUploaded = [...added, ...changed];
  report.outdated = outdated;

  if (!isOffline) {
    await runLimited(imgPaths, REQUESTS_LIMIT, async (imgPath) => {
      try {
        let response = await request(getPreviewUrl(cfg, images[imgPath].cdnId), {
          method: 'HEAD',
        }, MISSING_STATUSES);
        if (!response.ok) {
          report.missingOnCdn.push(imgPath);
        }
      } catch (error) {
        addNotChecked(`the CDN request failed: ${getErrorMessage(error)}`);
      }
    });
    report.missingOnCdn.sort();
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
