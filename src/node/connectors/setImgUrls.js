/**
 * Default image URLs accept only numeric sizes. Variants such as `max` get the URL of the original size.
 * With an own template the names can be valid, so they are not changed
 * @param {Partial<CITConfig>} cfg
 * @param {string} imgUrlTemplate
 * @param {string} originalUrlTemplate
 */
export function setImgUrls(cfg, imgUrlTemplate, originalUrlTemplate) {
  cfg.imgUrlTemplate ??= imgUrlTemplate;
  if (cfg.imgUrlTemplate === imgUrlTemplate) {
    cfg.originalUrlTemplate ??= originalUrlTemplate;
  }
}

export default setImgUrls;
