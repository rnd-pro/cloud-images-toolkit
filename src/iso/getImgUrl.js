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
 * @param {boolean} [isLarge]
 * @returns {string} URL of the smallest or the largest variant for the dashboard
 */
export function getPreviewUrl({ previewUrlTemplate, originalUrlTemplate, variants }, id, isLarge = false) {
  let sizes = getVariantsNum(variants);
  // Some collections have only names, such as `public`
  let list = sizes.length ? sizes : variants;
  return getImgUrl({
    imgUrlTemplate: previewUrlTemplate,
    originalUrlTemplate,
  }, id, list.at(isLarge ? -1 : 0));
}

export default getImgUrl;
