/**
 * @param {CITConfig} cfg
 * @returns {string} the image folder in the form that image paths start with
 */
export function getSrcFolder({ imgSrcFolder }) {
  return `${imgSrcFolder}/`.replace(/\/+$/, '/');
}

export default getSrcFolder;
