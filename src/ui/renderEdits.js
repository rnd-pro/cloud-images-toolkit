import { getResultArea, getTurnedSize } from './imageEdits.js';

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
 * @param {HTMLImageElement} picture - the original
 * @param {import('./imageEdits.js').FullEdits} edits
 * @param {string} type - of the new file
 * @returns {Promise<Blob>}
 */
export async function renderEdits(picture, edits, type) {
  let source = {
    width: picture.naturalWidth,
    height: picture.naturalHeight,
  };
  let turned = getTurnedSize(edits, source);
  let { left, top, width, height } = getResultArea(edits, source);
  let canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let ctx = canvas.getContext('2d');
  if (type === 'image/jpeg') {
    // It has no transparency
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.translate(turned.width / 2 - left, turned.height / 2 - top);
  if (edits.angle) {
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

  /** @type {Blob | null} */
  let blob = await new Promise((resolve) => canvas.toBlob(resolve, type, edits.quality / 100));
  if (blob?.type !== type) {
    throw new Error('The browser can not save this picture. It can be too large.');
  }
  return blob;
}

export default renderEdits;
