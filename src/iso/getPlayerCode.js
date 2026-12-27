/** @param {string} text */
let escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/**
 * @param {string} url - of the player
 * @param {Object} options
 * @param {string} options.title - for screen readers
 * @param {string} [options.aspectRatio]
 * @returns {string} code for web pages, without the referrer YouTube shows an error instead of the video
 */
export function getPlayerCode(url, { title, aspectRatio = '16/9' }) {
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
