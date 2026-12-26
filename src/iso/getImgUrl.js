import { fillTpl } from './fillTpl.js';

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

export default getImgUrl;
