/** @typedef {{ width: number, height: number }} Size */

/**
 * Place of an image in the stage, in CSS pixels
 * @typedef {{ scale: number, x: number, y: number }} ImageView
 */

/**
 * Visible part of an image, all values are from 0 to 1
 * @typedef {{ left: number, top: number, width: number, height: number }} ImagePart
 */

/** Space between an image and the edges of the stage */
const MARGIN = 10;

/** Zoom 1 is one pixel of the image for one pixel of the screen */
const ZOOM_STEPS = [.05, .1, .25, .33, .5, .67, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 32];

const MAX_ZOOM = ZOOM_STEPS.at(-1);

/** Sizes of one image differ a little after rounding in its variants */
const SIZE_TOLERANCE = .01;

/** @param {ImageView} view */
export let getZoom = ({ scale }) => scale * window.devicePixelRatio;

/** @param {ImageView} view */
export let getZoomText = (view) => `${Math.round(getZoom(view) * 100)}%`;

export let getActualScale = () => 1 / window.devicePixelRatio;

let getMaxScale = () => MAX_ZOOM / window.devicePixelRatio;

/**
 * @param {Size} image
 * @param {Size} stage
 */
export function getFitScale(image, stage) {
  return Math.min(
    (stage.width - MARGIN * 2) / image.width,
    (stage.height - MARGIN * 2) / image.height,
    getMaxScale(),
  );
}

/**
 * The whole image is visible, small images are not enlarged
 * @param {Size} image
 * @param {Size} stage
 */
export function getWholeScale(image, stage) {
  return Math.min(getFitScale(image, stage), getActualScale());
}

/**
 * @param {ImageView} view
 * @param {number} direction - 1 for a larger scale, -1 for a smaller one
 */
export function getNextScale(view, direction) {
  let zoom = getZoom(view);
  let nextZoom = direction > 0
    ? ZOOM_STEPS.find((step) => step > zoom * 1.01) ?? MAX_ZOOM
    : ZOOM_STEPS.findLast((step) => step < zoom / 1.01) ?? 0;
  return nextZoom / window.devicePixelRatio;
}

/**
 * @param {number} position
 * @param {number} imageSide
 * @param {number} stageSide
 */
function getPlace(position, imageSide, stageSide) {
  let space = stageSide - imageSide;
  let place = space > MARGIN * 2 ? space / 2 : Math.min(MARGIN, Math.max(space - MARGIN, position));
  // Pixels of the image match pixels of the screen
  return Math.round(place * window.devicePixelRatio) / window.devicePixelRatio;
}

/**
 * An image is in the middle of the stage, or it fills the stage if it is larger
 * @param {ImageView} view
 * @param {Size} image
 * @param {Size} stage
 * @returns {ImageView}
 */
export function placeView({ scale, x, y }, image, stage) {
  return {
    scale,
    x: getPlace(x, image.width * scale, stage.width),
    y: getPlace(y, image.height * scale, stage.height),
  };
}

/**
 * The point of the image under `point` stays there
 * @param {ImageView} view
 * @param {number} nextScale
 * @param {{ x: number, y: number }} point - in the stage
 * @param {Size} image
 * @param {Size} stage
 * @returns {ImageView}
 */
export function zoomView(view, nextScale, point, image, stage) {
  let minScale = getWholeScale(image, stage);
  let scale = Math.max(minScale, Math.min(getMaxScale(), nextScale));
  let ratio = scale / view.scale;
  return placeView({
    scale,
    x: point.x - (point.x - view.x) * ratio,
    y: point.y - (point.y - view.y) * ratio,
  }, image, stage);
}

/**
 * @param {ImageView} view
 * @param {Size} image
 * @param {Size} stage
 * @returns {ImagePart | null} null if the whole image is visible
 */
export function getVisiblePart({ scale, x, y }, image, stage) {
  let width = image.width * scale;
  let height = image.height * scale;
  if (width <= stage.width && height <= stage.height) {
    return null;
  }
  let left = Math.max(0, -x / width);
  let top = Math.max(0, -y / height);
  return {
    left,
    top,
    width: Math.min(1, (stage.width - x) / width) - left,
    height: Math.min(1, (stage.height - y) / height) - top,
  };
}

/**
 * A CDN turns photos by their EXIF data, so the proportions are taken from the loaded picture
 * @param {CloudImageDescriptor} image
 * @param {HTMLImageElement} picture
 * @returns {Size}
 */
export function getFullSize({ width, height }, { naturalWidth, naturalHeight }) {
  let fullSide = Math.max(Number(width) || 0, Number(height) || 0);
  let ratio = fullSide ? fullSide / Math.max(naturalWidth, naturalHeight) : 1;
  return {
    width: naturalWidth * ratio,
    height: naturalHeight * ratio,
  };
}

/**
 * @param {Size} a
 * @param {Size} b
 */
export function isSameSize(a, b) {
  return Math.abs(a.width / b.width - 1) < SIZE_TOLERANCE && Math.abs(a.height / b.height - 1) < SIZE_TOLERANCE;
}
