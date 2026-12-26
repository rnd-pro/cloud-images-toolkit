import { imageSize } from 'image-size';
import { getAspectRatio } from '../iso/getAspectRatio.js';

/**
 * @param {string} imgPath
 * @param {Uint8Array} imgBytes
 */
export function getFileInfo(imgPath, imgBytes) {
  let { width, height } = imageSize(new Uint8Array(imgBytes));
  return {
    imageName: imgPath.split('/').pop(),
    width: width.toString(),
    height: height.toString(),
    aspectRatio: getAspectRatio(width, height),
    srcFormat: imgPath.split('.').pop().toUpperCase(),
  };
}

export default getFileInfo;
