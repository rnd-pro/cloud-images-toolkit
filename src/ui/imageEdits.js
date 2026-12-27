/** @typedef {import('./imageView.js').Size} Size */
/** @typedef {{ x: number, y: number }} Point */

/**
 * Center and size of a frame, in pixels of the picture from its center
 * @typedef {Point & Size} Frame
 */

/** @typedef {Required<Omit<ImageEdits, 'source' | 'mark'>> & { mark: ImageMark | null }} FullEdits */

/** @type {ImageCrop} */
const WHOLE = {
  x: .5,
  y: .5,
  width: 1,
  height: 1,
};

/** @type {FullEdits} */
export const NO_EDITS = {
  isMirrored: false,
  turns: 0,
  angle: 0,
  crop: WHOLE,
  ratio: '',
  light: {},
  mark: null,
  quality: 90,
};

/** Settings of the crop tool */
export const NO_CROP = {
  isMirrored: NO_EDITS.isMirrored,
  turns: NO_EDITS.turns,
  angle: NO_EDITS.angle,
  crop: NO_EDITS.crop,
  ratio: NO_EDITS.ratio,
};

/** The saved order, so equal settings have an equal text */
const LIGHT_NAMES = [
  'brightness',
  'contrast',
  'highlights',
  'shadows',
  'warmth',
  'saturation',
  'sharpness',
  'blur',
];

export const MAX_ANGLE = 45;

/** In pixels of the picture */
const MIN_SIDE = 16;

/** Rounding must not move a frame that touches the edge */
const TOLERANCE = .001;

const SEARCH_STEPS = 30;

/** Digits of the saved shares, enough for a part of a pixel */
const DIGITS = 6;

/**
 * @param {Partial<ImageEdits>} [saved]
 * @returns {FullEdits}
 */
export function getFullEdits(saved = {}) {
  let { source, ...edits } = saved;
  return {
    ...NO_EDITS,
    ...edits,
  };
}

/**
 * @param {FullEdits} edits
 * @returns {Omit<ImageEdits, 'source'>} without the default values
 */
export function getChangedEdits(edits) {
  let crop = Object.fromEntries(Object.entries(edits.crop).map(([name, value]) => [name, Number(value.toFixed(DIGITS))]));
  return Object.fromEntries(Object.entries({
    ...edits,
    crop,
    mark: hasMark(edits) ? edits.mark : null,
  }).filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(NO_EDITS[name])));
}

/** @param {FullEdits} edits - equal ones have an equal text */
export let getEditsText = (edits) => JSON.stringify(getChangedEdits(edits));

/**
 * @param {FullEdits} edits
 * @param {ImageLight} changes
 * @returns {FullEdits}
 */
export function setLight(edits, changes) {
  let light = {
    ...edits.light,
    ...changes,
  };
  return {
    ...edits,
    light: Object.fromEntries(LIGHT_NAMES.filter((name) => light[name]).map((name) => [name, light[name]])),
  };
}

/** @param {FullEdits} edits */
export let hasLight = ({ light }) => Object.keys(light).length > 0;

/**
 * An empty text is not a watermark yet
 * @param {FullEdits} edits
 */
export let hasMark = ({ mark }) => Boolean(mark?.text || mark?.cdnId);

/**
 * @param {FullEdits} edits
 * @param {Size} source - size of the original picture
 * @returns {Size}
 */
export function getTurnedSize({ turns }, { width, height }) {
  return turns % 2 ? {
    width: height,
    height: width,
  } : {
    width,
    height,
  };
}

/**
 * @param {Point} point
 * @param {number} angle - degrees to the right
 * @returns {Point}
 */
export function rotatePoint({ x, y }, angle) {
  let radians = angle * Math.PI / 180;
  let cos = Math.cos(radians);
  let sin = Math.sin(radians);
  return {
    x: x * cos - y * sin,
    y: x * sin + y * cos,
  };
}

/**
 * @param {Size} size
 * @param {number} angle
 * @returns {Size} sides of the smallest straight frame around the rotated one
 */
export function getOuterSize({ width, height }, angle) {
  let radians = angle * Math.PI / 180;
  let cos = Math.abs(Math.cos(radians));
  let sin = Math.abs(Math.sin(radians));
  return {
    width: width * cos + height * sin,
    height: width * sin + height * cos,
  };
}

/**
 * @param {number} value
 * @param {number} limit
 */
let clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

/**
 * Makes the frame smaller and moves it, so it has no empty corners
 * @param {Frame} frame
 * @param {Size} size - of the turned picture
 * @param {number} angle - of the picture under the frame
 * @returns {Frame}
 */
function fitFrame(frame, size, angle) {
  let outer = getOuterSize(frame, angle);
  let scale = Math.min(1, size.width / outer.width, size.height / outer.height);
  let center = rotatePoint(frame, -angle);
  return {
    ...rotatePoint({
      x: clamp(center.x, Math.max(0, (size.width - outer.width * scale) / 2)),
      y: clamp(center.y, Math.max(0, (size.height - outer.height * scale) / 2)),
    }, angle),
    width: frame.width * scale,
    height: frame.height * scale,
  };
}

/**
 * @param {Frame} frame
 * @param {Size} size
 * @param {number} angle
 */
function isInside(frame, size, angle) {
  let outer = getOuterSize(frame, angle);
  let center = rotatePoint(frame, -angle);
  return Math.abs(center.x) + outer.width / 2 <= size.width / 2 + TOLERANCE
    && Math.abs(center.y) + outer.height / 2 <= size.height / 2 + TOLERANCE;
}

/**
 * @param {FullEdits} edits
 * @param {Size} source
 * @returns {Frame} as it is chosen, before it is fitted into the picture
 */
function getChosenFrame(edits, source) {
  let { crop } = edits;
  let { width, height } = getTurnedSize(edits, source);
  return {
    x: (crop.x - .5) * width,
    y: (crop.y - .5) * height,
    width: crop.width * width,
    height: crop.height * height,
  };
}

/**
 * @param {FullEdits} edits
 * @param {Size} source
 * @returns {Frame} the visible frame
 */
export function getFrame(edits, source) {
  return fitFrame(getChosenFrame(edits, source), getTurnedSize(edits, source), edits.angle);
}

/**
 * @param {FullEdits} edits
 * @param {Size} source
 * @param {Frame} frame
 * @returns {FullEdits}
 */
function withFrame(edits, source, frame) {
  let { width, height } = getTurnedSize(edits, source);
  return {
    ...edits,
    crop: {
      x: frame.x / width + .5,
      y: frame.y / height + .5,
      width: frame.width / width,
      height: frame.height / height,
    },
  };
}

/** @param {string} ratio */
let parseRatio = (ratio) => ratio.split(':').map(Number);

/** @param {string} ratio */
let swapRatio = (ratio) => ratio.split(':').reverse().join(':');

/** @param {string} ratio - "16:9" and "9:16" are one choice */
export let getRatioKey = (ratio) => parseRatio(ratio).sort((a, b) => b - a).join(':');

/**
 * The frame keeps its center and its area
 * @param {FullEdits} edits
 * @param {Size} source
 * @param {string} ratio - empty for a free frame
 * @returns {FullEdits}
 */
export function setRatio(edits, source, ratio) {
  if (!ratio) {
    return {
      ...edits,
      ratio,
    };
  }
  let [width, height] = parseRatio(ratio);
  let frame = getChosenFrame(edits, source);
  let side = Math.sqrt(frame.width * frame.height * width / height);
  return withFrame({
    ...edits,
    ratio,
  }, source, {
    ...frame,
    width: side,
    height: side * height / width,
  });
}

/**
 * A wide frame becomes a tall one
 * @param {FullEdits} edits
 * @param {Size} source
 * @returns {FullEdits}
 */
export function swapSides(edits, source) {
  let frame = getChosenFrame(edits, source);
  return withFrame({
    ...edits,
    ratio: swapRatio(edits.ratio),
  }, source, {
    ...frame,
    width: frame.height,
    height: frame.width,
  });
}

/**
 * @param {FullEdits} edits
 * @param {1 | -1} direction - 1 is to the right
 * @returns {FullEdits}
 */
export function turn(edits, direction) {
  let { turns, crop, ratio } = edits;
  return {
    ...edits,
    turns: (turns + direction + 4) % 4,
    ratio: swapRatio(ratio),
    crop: {
      x: direction > 0 ? 1 - crop.y : crop.y,
      y: direction > 0 ? crop.x : 1 - crop.x,
      width: crop.height,
      height: crop.width,
    },
  };
}

/**
 * Left and right are swapped as they are seen
 * @param {FullEdits} edits
 * @returns {FullEdits}
 */
export function mirror(edits) {
  let { isMirrored, turns, angle, crop } = edits;
  return {
    ...edits,
    isMirrored: !isMirrored,
    turns: (4 - turns) % 4,
    angle: angle && -angle,
    crop: {
      ...crop,
      x: 1 - crop.x,
    },
  };
}

/**
 * @param {FullEdits} edits
 * @param {Size} source
 * @returns {boolean} false if the frame has no free place at its sides
 */
export function canMoveFrame(edits, source) {
  let size = getTurnedSize(edits, source);
  let outer = getOuterSize(getFrame(edits, source), edits.angle);
  return size.width - outer.width > TOLERANCE || size.height - outer.height > TOLERANCE;
}

/**
 * @param {FullEdits} edits - at the start of the movement
 * @param {Size} source
 * @param {Point} shift
 * @returns {FullEdits}
 */
export function moveFrame(edits, source, shift) {
  let frame = getFrame(edits, source);
  return withFrame(edits, source, fitFrame({
    ...frame,
    x: frame.x + shift.x,
    y: frame.y + shift.y,
  }, getTurnedSize(edits, source), edits.angle));
}

/**
 * @param {Frame} frame
 * @param {Point} handle - side of the frame that is moved, from -1 to 1. The opposite side stays
 * @param {Size} size
 * @returns {Frame}
 */
function resize(frame, handle, { width, height }) {
  return {
    x: frame.x + handle.x * (width - frame.width) / 2,
    y: frame.y + handle.y * (height - frame.height) / 2,
    width,
    height,
  };
}

/**
 * @param {Frame} from - fits into the picture
 * @param {Frame} to
 * @param {(frame: Frame) => boolean} canUse
 * @returns {Frame} the last one on the way that fits too
 */
function getLastFitting(from, to, canUse) {
  if (canUse(to)) {
    return to;
  }
  let mix = (/** @type {number} */ part) => /** @type {Frame} */ (Object.fromEntries(
    Object.keys(from).map((name) => [name, from[name] + (to[name] - from[name]) * part]),
  ));
  let start = 0;
  let end = 1;
  for (let step = 0; step < SEARCH_STEPS; step++) {
    let middle = (start + end) / 2;
    if (canUse(mix(middle))) {
      start = middle;
    } else {
      end = middle;
    }
  }
  return mix(start);
}

/**
 * @param {FullEdits} edits - at the start of the movement
 * @param {Size} source
 * @param {Point} handle - side or corner that is moved: -1, 0 or 1
 * @param {Point} shift
 * @returns {FullEdits}
 */
export function resizeFrame(edits, source, handle, shift) {
  let size = getTurnedSize(edits, source);
  let frame = getFrame(edits, source);
  let canUse = (/** @type {Frame} */ item) => isInside(item, size, edits.angle);
  let minSide = Math.min(MIN_SIDE, frame.width, frame.height);
  let width = Math.max(minSide, frame.width + handle.x * shift.x);
  let height = Math.max(minSide, frame.height + handle.y * shift.y);

  if (edits.ratio) {
    let [ratioWidth, ratioHeight] = parseRatio(edits.ratio);
    let ratio = ratioWidth / ratioHeight;
    let side = Math.max(handle.x ? width : 0, handle.y ? height * ratio : 0, minSide, minSide * ratio);
    return withFrame(edits, source, getLastFitting(frame, resize(frame, handle, {
      width: side,
      height: side / ratio,
    }), canUse));
  }

  let wide = getLastFitting(frame, resize(frame, handle, {
    width,
    height: frame.height,
  }), canUse);
  return withFrame(edits, source, getLastFitting(wide, resize(frame, handle, {
    width: wide.width,
    height,
  }), canUse));
}

/**
 * @param {FullEdits} edits
 * @param {Size} source
 * @returns {{ left: number, top: number, width: number, height: number }} whole pixels of the turned picture
 */
export function getResultArea(edits, source) {
  let size = getTurnedSize(edits, source);
  let frame = getFrame(edits, source);
  let isRotated = edits.angle !== 0;
  // The edge of a rotated picture is half transparent
  let [width, height] = [frame.width, frame.height].map((side) => Math.max(1, isRotated ? Math.floor(side) - 1 : Math.round(side)));
  let left = frame.x + (size.width - width) / 2;
  let top = frame.y + (size.height - height) / 2;
  return {
    left: isRotated ? left : Math.max(0, Math.min(size.width - width, Math.round(left))),
    top: isRotated ? top : Math.max(0, Math.min(size.height - height, Math.round(top))),
    width,
    height,
  };
}
