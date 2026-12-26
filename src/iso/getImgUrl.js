import { fillTpl } from './fillTpl.js';
import { getVariantsNum } from './getVariantsNum.js';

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

export default getImgUrl;
