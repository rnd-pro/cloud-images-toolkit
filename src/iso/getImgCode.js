import { getImgUrl } from './getImgUrl.js';
import { getVariantsNum } from './getVariantsNum.js';

/**
 * 
 * @param {String} id 
 * @param {String} urlTemplate
 * @param {String[]} [breakpoints]
 * @param {String} [alt] 
 * @param {String} [originalUrlTemplate] - for variants that are not sizes
 * @returns {String}
 */
export function getImgCode(id, urlTemplate, breakpoints = [
  '320',
  '640',
  '860',
  '1024',
  '1200',
  '1600',
  '2048',
], alt = '', originalUrlTemplate = urlTemplate) {
 
  let templates = {
    imgUrlTemplate: urlTemplate,
    originalUrlTemplate,
  };
  let bpArr = getVariantsNum(breakpoints);

  let srcset = bpArr.map((bp) => {
    return `${getImgUrl(templates, id, bp)} ${bp}w`;
  }).join(', ');

  let sizes = bpArr.map((bp) => {
    return `(max-width: ${bp}px) ${bp}px`;
  }).join(', ');

  let maxSize = breakpoints[breakpoints.length - 1];

  let altText = alt.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

  return /*html*/ `<img 
  loading="lazy"
  decoding="async"
  src="${getImgUrl(templates, id, maxSize)}"${srcset && `
  srcset="${srcset}" 
  sizes="${sizes}"`}
  alt="${altText}" />`;
};

export default getImgCode;