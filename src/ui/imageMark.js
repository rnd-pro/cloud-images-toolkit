/** @typedef {import('./imageView.js').Size} Size */
/** @typedef {import('./imageEdits.js').Point} Point */
/** @typedef {import('./renderLight.js').Area} Area */

/** The usual distance to the sides, the mark snaps to it */
const MARGIN = 3.5;

const OPACITY = 80;

/** A repeated mark covers the picture, so it is almost transparent at first */
const REPEATED_OPACITY = 30;

const PLACE = {
  opacity: OPACITY,
  sideX: 1,
  sideY: 1,
  x: MARGIN,
  y: MARGIN,
};

const REPEAT = {
  isRepeated: true,
  gap: 14,
  angle: -30,
};

const TEXT_SIZES = {
  min: 1,
  max: 30,
};

const PICTURE_SIZES = {
  min: 2,
  max: 100,
};

/** @param {ImageMark} mark */
export let isTextMark = ({ text }) => text !== undefined;

/** @param {ImageMark} mark */
export let getSizeLimits = (mark) => isTextMark(mark) ? TEXT_SIZES : PICTURE_SIZES;

/**
 * @param {string} text
 * @returns {ImageMark}
 */
export let createTextMark = (text) => ({
  text,
  font: 'sans',
  color: '#ffffff',
  size: 4,
  ...PLACE,
});

/**
 * @param {string} cdnId
 * @returns {ImageMark}
 */
export let createPictureMark = (cdnId) => ({
  cdnId,
  size: 16,
  ...PLACE,
});

/**
 * @param {ImageMark} mark
 * @returns {ImageMark} the same text or picture with the first settings
 */
export let resetMark = (mark) => isTextMark(mark) ? createTextMark(mark.text) : createPictureMark(mark.cdnId);

/** @param {boolean} isRepeated */
export let getFirstOpacity = (isRepeated) => isRepeated ? REPEATED_OPACITY : OPACITY;

/**
 * The opacity that is chosen by hand stays
 * @param {ImageMark} mark
 * @param {boolean} isRepeated
 * @returns {ImageMark}
 */
export function setRepeated({ isRepeated: wasRepeated, gap, angle, ...mark }, isRepeated) {
  return {
    ...mark,
    ...(isRepeated && REPEAT),
    opacity: mark.opacity === getFirstOpacity(!isRepeated) ? getFirstOpacity(isRepeated) : mark.opacity,
  };
}

/**
 * @param {ImageMark} mark
 * @param {number} sideX
 * @param {number} sideY
 * @returns {ImageMark}
 */
export let setMarkSides = (mark, sideX, sideY) => ({
  ...mark,
  sideX,
  sideY,
  x: Math.abs(sideX) * MARGIN,
  y: Math.abs(sideY) * MARGIN,
});

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 */
let limit = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * @param {number} side
 * @param {number} distance
 * @param {number} space - between the mark and the other side when it is at the first one
 */
let getStart = (side, distance, space) => limit([distance, space / 2, space - distance][side + 1], 0, space);

/**
 * The mark is never larger than the picture
 * @param {ImageMark} mark
 * @param {number} ratio - its width for the height 1
 * @param {Size} result
 * @returns {Area}
 */
export function getMarkBox(mark, ratio, result) {
  let unit = result.width / 100;
  let size = mark.size * unit;
  let width = Math.min(isTextMark(mark) ? size * ratio : size, result.width, result.height * ratio);
  let height = width / ratio;
  return {
    left: getStart(mark.sideX, mark.x * unit, result.width - width),
    top: getStart(mark.sideY, mark.y * unit, result.height - height),
    width,
    height,
  };
}

/**
 * @param {number} start
 * @param {number} space
 * @param {number} unit
 * @returns {[number, number]} the nearest side, and the distance to it
 */
function getNearest(start, space, unit) {
  if (Math.abs(start - space / 2) < .5) {
    return [0, 0];
  }
  let side = start < space / 2 ? -1 : 1;
  return [side, Number(((side < 0 ? start : space - start) / unit).toFixed(2))];
}

/**
 * @param {ImageMark} mark
 * @param {Area} box
 * @param {Size} result
 * @returns {ImageMark}
 */
function placeMark(mark, { left, top, width, height }, result) {
  let unit = result.width / 100;
  let [sideX, x] = getNearest(left, result.width - width, unit);
  let [sideY, y] = getNearest(top, result.height - height, unit);
  return {
    ...mark,
    sideX,
    sideY,
    x,
    y,
  };
}

/**
 * @param {number} start
 * @param {number} space
 * @param {number} margin
 * @param {number} reach
 */
function snap(start, space, margin, reach) {
  let place = limit(start, 0, space);
  return [margin, space / 2, space - margin].find((target) => target >= 0 && Math.abs(place - target) < reach) ?? place;
}

/**
 * @param {ImageMark} mark
 * @param {number} ratio
 * @param {Size} result
 * @param {Point} shift - in pixels of the result
 * @param {number} reach - how near to the margins and the middle the mark snaps
 * @returns {ImageMark}
 */
export function moveMark(mark, ratio, result, shift, reach) {
  let box = getMarkBox(mark, ratio, result);
  let margin = MARGIN * result.width / 100;
  return placeMark(mark, {
    ...box,
    left: snap(box.left + shift.x, result.width - box.width, margin, reach),
    top: snap(box.top + shift.y, result.height - box.height, margin, reach),
  }, result);
}

/**
 * The opposite corner stays. A mark in the middle grows in both directions
 * @param {ImageMark} mark
 * @param {number} ratio
 * @param {Size} result
 * @param {Point} corner - 1 for the right or bottom side, -1 for the other one
 * @param {Point} shift - in pixels of the result
 * @returns {ImageMark}
 */
export function resizeMark(mark, ratio, result, corner, shift) {
  let box = getMarkBox(mark, ratio, result);
  let { left, top, width, height } = box;
  let isMiddleX = !mark.sideX;
  let isMiddleY = !mark.sideY;
  let x = corner.x * shift.x * (isMiddleX ? 2 : 1);
  let y = corner.y * shift.y * (isMiddleY ? 2 : 1);
  let scale = 1 + (x * width + y * height) / (width ** 2 + height ** 2);
  let maxWidth = isMiddleX ? result.width : corner.x > 0 ? result.width - left : left + width;
  let maxHeight = isMiddleY ? result.height : corner.y > 0 ? result.height - top : top + height;

  let size = (isTextMark(mark) ? height : width) / result.width * 100;
  let { min, max } = getSizeLimits(mark);
  let next = Math.min(limit(size * scale, min, max), size * maxWidth / width, size * maxHeight / height);
  // Rounded down, so the opposite corner does not move at the edge
  let nextSize = Math.max(min, Math.floor(next * 10) / 10);
  let nextWidth = width * nextSize / size;
  let nextHeight = height * nextSize / size;
  let placed = placeMark(mark, {
    left: corner.x > 0 ? left : left + width - nextWidth,
    top: corner.y > 0 ? top : top + height - nextHeight,
    width: nextWidth,
    height: nextHeight,
  }, result);
  return {
    ...placed,
    size: nextSize,
    ...(isMiddleX && {
      sideX: 0,
      x: 0,
    }),
    ...(isMiddleY && {
      sideY: 0,
      y: 0,
    }),
  };
}

/**
 * @param {ImageMark} mark
 * @param {Size} result
 * @returns {{ x: number | null, y: number | null }} lines that the mark touches after it snaps, in pixels of the result
 */
export function getMarkGuides({ sideX, sideY, x, y }, { width, height }) {
  let margin = MARGIN * width / 100;
  /**
   * @param {number} side
   * @param {number} distance
   * @param {number} length
   */
  let getGuide = (side, distance, length) => side && distance !== MARGIN ? null : [margin, length / 2, length - margin][side + 1];
  return {
    x: getGuide(sideX, x, width),
    y: getGuide(sideY, y, height),
  };
}
