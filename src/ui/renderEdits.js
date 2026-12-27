import { getResultArea, getTurnedSize, hasLight, hasMark } from './imageEdits.js';
import { renderLight } from './renderLight.js';
import { drawMark } from './renderMark.js';

/** @type {Record<string, string>} */
const MIME_TYPES = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

/** What the browser can save, by the type */
let savedTypes = new Map();

/** @param {string} name - of a file, or its extension */
export let getMimeType = (name) => MIME_TYPES[name.split('.').pop().toLowerCase()] || '';

/** @param {string} type */
export let hasQuality = (type) => Boolean(type) && type !== 'image/png';

/**
 * Safari does not save WEBP, most browsers do not save AVIF
 * @param {string} type
 * @returns {boolean}
 */
export function canSaveType(type) {
  if (!savedTypes.has(type)) {
    let canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    savedTypes.set(type, canvas.toDataURL(type).startsWith(`data:${type}`));
  }
  return savedTypes.get(type);
}

/**
 * Only the crop and the turns
 * @param {HTMLImageElement | HTMLCanvasElement} picture - all pixels of the original
 * @param {import('./imageEdits.js').FullEdits} edits
 * @param {Object} [options]
 * @param {number} [options.density] - pixels of the result for a pixel of the picture
 * @param {string} [options.ground] - color under transparent parts
 * @returns {HTMLCanvasElement}
 */
export function drawEdits(picture, edits, { density = 1, ground = '' } = {}) {
  let source = {
    width: picture instanceof HTMLImageElement ? picture.naturalWidth : picture.width,
    height: picture instanceof HTMLImageElement ? picture.naturalHeight : picture.height,
  };
  let turned = getTurnedSize(edits, source);
  let { left, top, width, height } = getResultArea(edits, source);
  let canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * density));
  canvas.height = Math.max(1, Math.round(height * density));
  let ctx = canvas.getContext('2d');
  if (ground) {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.scale(density, density);
  ctx.translate(turned.width / 2 - left, turned.height / 2 - top);
  if (edits.angle || density !== 1) {
    ctx.imageSmoothingQuality = 'high';
    ctx.rotate(edits.angle * Math.PI / 180);
  } else {
    ctx.imageSmoothingEnabled = false;
  }
  // Exact numbers, so the pixels stay the same without an angle
  let cos = [1, 0, -1, 0][edits.turns];
  let sin = [0, 1, 0, -1][edits.turns];
  ctx.transform(cos, sin, -sin, cos, 0, 0);
  ctx.scale(edits.isMirrored ? -1 : 1, 1);
  ctx.drawImage(picture, -source.width / 2, -source.height / 2);
  return canvas;
}

/**
 * @param {HTMLImageElement | HTMLCanvasElement} picture - with the changed light
 * @param {import('./imageEdits.js').FullEdits} edits
 * @param {string} type - of the file
 * @param {HTMLImageElement | null} markPicture - if the watermark is not a text
 * @returns {HTMLCanvasElement}
 */
export function drawResult(picture, edits, type, markPicture) {
  let canvas = drawEdits(picture, edits, {
    // It has no transparency
    ground: type === 'image/jpeg' ? '#fff' : '',
  });
  if (hasMark(edits)) {
    let ctx = canvas.getContext('2d');
    ctx.resetTransform();
    drawMark(ctx, canvas, edits.mark, markPicture);
  }
  return canvas;
}

/**
 * @param {HTMLImageElement} picture - the original
 * @param {import('./imageEdits.js').FullEdits} edits
 * @param {string} type - of the new file
 * @param {HTMLImageElement | null} markPicture - if the watermark is not a text
 * @returns {Promise<Blob>}
 */
export async function renderEdits(picture, edits, type, markPicture) {
  let canvas = drawResult(hasLight(edits) ? renderLight(picture, edits.light) : picture, edits, type, markPicture);
  /** @type {Blob | null} */
  let blob = await new Promise((resolve) => canvas.toBlob(resolve, type, edits.quality / 100));
  if (blob?.type !== type) {
    throw new Error('The browser can not save this picture. It can be too large.');
  }
  return blob;
}

export default renderEdits;
