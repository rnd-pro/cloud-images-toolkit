import { fillTpl } from './fillTpl.js';

/** @param {string} text */
let escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/**
 * @param {string} playerUrlTemplate
 * @param {string} imgPath - the file name is the title of a video without a description
 * @param {Partial<CloudImageDescriptor>} video
 * @returns {string} code for web pages, without the referrer YouTube shows an error instead of the video
 */
export function getPlayerCode(playerUrlTemplate, imgPath, { cdnId, alt, aspectRatio = '16/9' }) {
  let url = fillTpl(playerUrlTemplate, {
    UID: cdnId,
  });
  let name = imgPath.split('/').pop();
  let title = alt || name.slice(0, name.lastIndexOf('.'));
  return /*html*/ `<iframe
  src="${escape(url)}"
  title="${escape(title)}"
  style="width: 100%; aspect-ratio: ${aspectRatio}; border: none;"
  loading="lazy"
  referrerpolicy="strict-origin-when-cross-origin"
  allow="encrypted-media; picture-in-picture; web-share"
  allowfullscreen></iframe>`;
}

export default getPlayerCode;
