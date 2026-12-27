/** @typedef {import('./renderLight.js').Area} Area */

/**
 * Firefox takes only the nearest pixels, so a much smaller picture is made in steps
 * @param {CanvasImageSource} picture
 * @param {Area} area
 * @param {number} width - of the result
 * @param {number} height
 * @returns {HTMLCanvasElement}
 */
export function shrinkPicture(picture, area, width, height) {
  let isLast = area.width < width * 2 && area.height < height * 2;
  let canvas = document.createElement('canvas');
  canvas.width = isLast ? width : Math.max(width, Math.ceil(area.width / 2));
  canvas.height = isLast ? height : Math.max(height, Math.ceil(area.height / 2));
  let ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = canvas.width !== area.width || canvas.height !== area.height;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, area.left, area.top, area.width, area.height, 0, 0, canvas.width, canvas.height);
  return isLast ? canvas : shrinkPicture(canvas, {
    left: 0,
    top: 0,
    width: canvas.width,
    height: canvas.height,
  }, width, height);
}

export default shrinkPicture;
