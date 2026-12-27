/** Video services do not take other formats */
export const COVER_TYPES = [
  'jpg',
  'jpeg',
  'png',
];

/**
 * @param {string} imgPath
 * @returns {boolean}
 */
export let isCoverType = (imgPath) => COVER_TYPES.includes(imgPath.split('.').pop().toLowerCase());
