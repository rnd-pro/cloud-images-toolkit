import { fillTpl } from './fillTpl.js';
import { getVariantsNum } from './getVariantsNum.js';

/**
 * 
 * @param {String} id 
 * @param {String} urlTemplate
 * @param {String[]} [breakpoints]
 * @param {String} [alt] 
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
], alt = '') {
 
  let bpArr = getVariantsNum(breakpoints);

  let srcset = bpArr.map((bp) => {
    return `${fillTpl(urlTemplate, {
      UID: id,
      VARIANT: bp,
    })} ${bp}w`;
  }).join(', ');

  let sizes = bpArr.map((bp) => {
    return `(max-width: ${bp}px) ${bp}px`;
  }).join(', ');

  let maxSize = breakpoints[breakpoints.length - 1];

  let altText = alt.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

  return /*html*/ `<img 
  loading="lazy"
  decoding="async"
  src="${fillTpl(urlTemplate, {
    UID: id,
    VARIANT: maxSize,
  })}"
  srcset="${srcset}" 
  sizes="${sizes}"
  alt="${altText}" />`;
};

export default getImgCode;