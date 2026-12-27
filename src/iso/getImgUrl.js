import { fillTpl } from './fillTpl.js';
import { getVariantsNum } from './getVariantsNum.js';
import { getServiceConfig, isClosed } from './serviceConfig.js';

/**
 * @param {Pick<CITConfig, 'imgUrlTemplate' | 'originalUrlTemplate'>} templates
 * @param {string} id
 * @param {string | number} variant
 * @returns {string}
 */
export function getImgUrl({ imgUrlTemplate, originalUrlTemplate }, id, variant) {
  let isSize = !Number.isNaN(parseInt(String(variant)));
  return fillTpl(isSize ? imgUrlTemplate : originalUrlTemplate || imgUrlTemplate, {
    UID: id,
    VARIANT: variant,
  });
}

/**
 * @param {Partial<CITConfig>} cfg
 * @param {string} id
 * @param {number} [minSize] - without it the smallest variant is used, `Infinity` means the original size
 * @returns {string}
 */
export function getPreviewUrl({ previewUrlTemplate, originalUrlTemplate, variants }, id, minSize = 0) {
  let sizes = getVariantsNum(variants);
  // Names, such as `max` or `public`, are not sizes
  let names = variants.filter((variant) => Number.isNaN(parseInt(variant)));
  let isNamed = names.length > 0 && (minSize === Infinity || !sizes.length);
  let variant = isNamed ? names.at(minSize ? -1 : 0) : sizes.find((size) => size >= minSize) ?? sizes.at(-1);
  return getImgUrl({
    imgUrlTemplate: previewUrlTemplate,
    originalUrlTemplate,
  }, id, variant);
}

/**
 * @param {Partial<CITConfig>} cfg
 * @param {CdnImageVersion & { visibility?: VideoVisibility }} item - image or video
 * @param {number} [minSize]
 * @returns {string} for services where the ID is not enough the address is in the data. Empty for a picture that nobody can see
 */
export function getItemPreviewUrl(cfg, { cdnId, posterUrl, visibility }, minSize) {
  if (isClosed(cfg, { cdnId, visibility })) {
    return '';
  }
  let serviceCfg = getServiceConfig(cfg, cdnId);
  return serviceCfg.previewUrlTemplate ? getPreviewUrl(serviceCfg, cdnId, minSize) : posterUrl || '';
}

export default getImgUrl;
