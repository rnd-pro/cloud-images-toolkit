import { createWidgetData } from './createWidgetData.js';
import { fillTpl } from './fillTpl.js';
import { getPreviewUrl } from './getImgUrl.js';
import { getVariantsNum } from './getVariantsNum.js';

/** Enough for a widget that is as wide as the page */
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
 * @param {Pick<CloudImageDescriptor, 'cdnId' | 'cover' | 'posterUrl'>} video
 * @param {Pick<CITConfig, 'widgetFields' | 'previewUrlTemplate' | 'variants'>} videoCfg - config of the videos
 * @param {ImageConfig} cfg - config of the collection, the cover is one of its images
 * @returns {WidgetData}
 */
export function createVideoWidget({ cdnId, cover, posterUrl }, videoCfg, cfg) {
  // After a new upload the picture can still be the one of the old video
  let servicePicture = posterUrl?.includes(cdnId) ? posterUrl : getPreviewUrl(videoCfg, cdnId);
  return {
    ...createWidgetData('video', cfg, []),
    ...Object.fromEntries(Object.entries(videoCfg.widgetFields).map(([field, template]) => [field, fillTpl(template, {
      UID: cdnId,
    })])),
    coverUrl: cover ? getCoverUrl(cfg, cover.cdnId) : servicePicture,
  };
}

export default createVideoWidget;
