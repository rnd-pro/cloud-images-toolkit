import { LightRenderer, getReach } from './LightRenderer.js';

/** Larger pictures are drawn in parts, because the graphics card has a limit */
const PART_SIZE = 2048;

/** The parts begin at the same places in the smaller copies of the picture */
const PART_STEP = 64;

/**
 * @typedef {Object} Area
 * @property {number} left
 * @property {number} top
 * @property {number} width
 * @property {number} height
 */

/**
 * @param {HTMLImageElement} picture
 * @param {Area} area
 * @param {number} [density] - pixels of the result for a pixel of the picture
 */
export function cutPicture(picture, { left, top, width, height }, density = 1) {
  let canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  let ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = density !== 1;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, left, top, width, height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * @param {number} length - of a side of the picture
 * @param {number} reach
 * @returns {{ start: number, length: number, from: number, to: number }[]} parts, and what is used from them
 */
export function getParts(length, reach) {
  if (length <= PART_SIZE) {
    return [
      {
        start: 0,
        length,
        from: 0,
        to: length,
      },
    ];
  }
  let margin = Math.ceil(reach / PART_STEP) * PART_STEP;
  let step = PART_SIZE - margin * 2;
  let count = Math.ceil((length - margin * 2) / step);
  return Array.from({
    length: count,
  }, (_, index) => {
    let start = index * step;
    return {
      start,
      length: Math.min(PART_SIZE, length - start),
      from: index ? start + margin : 0,
      to: index === count - 1 ? length : start + margin + step,
    };
  });
}

/**
 * @param {HTMLImageElement} picture
 * @param {ImageLight} light
 * @returns {HTMLCanvasElement} the whole picture with all its pixels
 */
export function renderLight(picture, light) {
  let { naturalWidth: width, naturalHeight: height } = picture;
  let side = Math.max(width, height);
  let reach = getReach(light, side);
  let canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let ctx = canvas.getContext('2d');
  let renderer = new LightRenderer();
  for (let row of getParts(height, reach)) {
    for (let column of getParts(width, reach)) {
      renderer.setSource(cutPicture(picture, {
        left: column.start,
        top: row.start,
        width: column.length,
        height: row.length,
      }));
      renderer.render(light, side);
      if (renderer.isLost) {
        throw new Error('The graphics card is busy, try it again');
      }
      let size = [column.to - column.from, row.to - row.from];
      ctx.drawImage(renderer.canvas, column.from - column.start, row.from - row.start, size[0], size[1], column.from, row.from, size[0], size[1]);
    }
  }
  renderer.destroy();
  return canvas;
}

export default renderLight;
