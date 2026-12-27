import { getMarkBox, isTextMark } from './imageMark.js';
import { shrinkPicture } from './shrinkPicture.js';

/** Every computer has one font of each list */
const FONTS = {
  sans: 'Arial, Helvetica, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: '"Courier New", Courier, monospace',
};

const WEIGHT = 700;

/** Letters are measured at this size */
const TEST_SIZE = 100;

/** Place of the baseline in the height of the text */
const BASELINE = .82;

/** A very small mark is not repeated more often, in shares of the width */
const MIN_STEP = .03;

/**
 * @param {ImageMark} mark
 * @param {number} size
 */
let getFont = ({ font }, size) => `${WEIGHT} ${size}px ${FONTS[font] || FONTS.sans}`;

let testCtx = null;

/**
 * @param {ImageMark} mark
 * @param {HTMLImageElement | null} picture - of the mark, if it is not a text
 * @returns {number} width for the height 1
 */
export function getMarkRatio(mark, picture) {
  if (!isTextMark(mark)) {
    return picture.naturalWidth / picture.naturalHeight;
  }
  testCtx ??= document.createElement('canvas').getContext('2d');
  testCtx.font = getFont(mark, TEST_SIZE);
  return Math.max(1, testCtx.measureText(mark.text).width) / TEST_SIZE;
}

/**
 * @param {CanvasRenderingContext2D} ctx - its unit is a pixel of the result
 * @param {import('./imageView.js').Size} result
 * @param {ImageMark} mark
 * @param {HTMLImageElement | null} picture - of the mark, if it is not a text
 */
export function drawMark(ctx, result, mark, picture) {
  let { left, top, width, height } = getMarkBox(mark, getMarkRatio(mark, picture), result);
  let scale = ctx.getTransform().a;
  // A drawing is not read again for each copy
  let needsPixels = picture && (mark.isRepeated || picture.naturalWidth > width * scale * 2);
  let source = needsPixels ? shrinkPicture(picture, {
    left: 0,
    top: 0,
    width: picture.naturalWidth,
    height: picture.naturalHeight,
  }, Math.ceil(width * scale), Math.ceil(height * scale)) : picture;
  /**
   * @param {number} x
   * @param {number} y
   */
  let draw = (x, y) => {
    if (isTextMark(mark)) {
      ctx.fillText(mark.text, x, y + height * BASELINE);
    } else {
      ctx.drawImage(source, x, y, width, height);
    }
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, result.width, result.height);
  ctx.clip();
  ctx.globalAlpha = mark.opacity / 100;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.font = getFont(mark, height);
  ctx.fillStyle = mark.color || '';
  if (mark.isRepeated) {
    let gap = mark.gap / 100 * result.width;
    let stepX = Math.max(width + gap, MIN_STEP * result.width);
    let stepY = Math.max(height + gap, MIN_STEP * result.width);
    let reach = Math.hypot(result.width, result.height) / 2;
    let columns = Math.ceil(reach / stepX) + 1;
    let rows = Math.ceil(reach / stepY) + 1;
    ctx.translate(result.width / 2, result.height / 2);
    ctx.rotate(mark.angle * Math.PI / 180);
    for (let row = -rows; row <= rows; row++) {
      for (let column = -columns; column <= columns; column++) {
        draw((column + (row % 2 ? .5 : 0)) * stepX - width / 2, row * stepY - height / 2);
      }
    }
  } else {
    draw(left, top);
  }
  ctx.restore();
}
