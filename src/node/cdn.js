import { Activity } from './Activity.js';

/** How many images of a collection are uploaded, downloaded or deleted at the same time */
export const CDN_REQUESTS_LIMIT = 4;

/**
 * @param {Collection} collection
 * @param {CdnUploadSource} image
 * @returns {Promise<CdnImageVersion>}
 */
export async function uploadToCdn({ cfg, connector }, image) {
  let { cdnId, remoteId, uploadDate } = await connector.upload(image, cfg, Activity.get(cfg).request) || {};
  if (!cdnId) {
    throw new Error('The CDN returned no image ID');
  }
  return {
    cdnId,
    ...(remoteId && {
      remoteId,
    }),
    uploadDate: uploadDate || new Date().toISOString(),
  };
}
