import { getItemPreviewUrl, getPreviewUrl } from './getImgUrl.js';
import { getVariantsNum } from './getVariantsNum.js';

/** Enough for a video that is as wide as the page */
const COVER_WIDTH = 1280;

/** @typedef {Pick<CITConfig, 'imgUrlTemplate' | 'originalUrlTemplate' | 'variants'>} ImageConfig */

/**
 * @param {ImageConfig} cfg
 * @param {string} cdnId
 */
function getCoverUrl(cfg, cdnId) {
  let hasSize = getVariantsNum(cfg.variants).some((size) => size >= COVER_WIDTH);
  return getPreviewUrl({
    ...cfg,
    previewUrlTemplate: cfg.imgUrlTemplate,
  }, cdnId, hasSize ? COVER_WIDTH : Infinity);
}

/**
 * @param {Pick<VideoDescriptor, 'cdnId' | 'service' | 'cover' | 'posterUrl'>} video
 * @param {Partial<CITConfig>} videoCfg - config of the videos
 * @param {ImageConfig} cfg - config of the collection, the cover is one of its images
 * @returns {string} URL of the picture that a page shows before the playing
 */
export function getVideoPoster({ cdnId, service, cover, posterUrl }, videoCfg, cfg) {
  if (cover) {
    return getCoverUrl(cfg, cover.cdnId);
  }
  // After a new upload the picture can still be the one of the old video
  return posterUrl && (service || posterUrl.includes(cdnId)) ? posterUrl : getItemPreviewUrl(videoCfg, /** @type {CdnImageVersion} */ ({
    cdnId,
    service,
  }));
}

export default getVideoPoster;
