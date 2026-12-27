import { getImageCount } from './widgetImageList.js';

/** @type {Record<string, Pick<SpotAxis, 'stateKey' | 'step' | 'hasImages'>>} */
const AXES = {
  spinner: {
    stateKey: 'frame',
    step: 1,
    hasImages: true,
  },
  gallery: {
    stateKey: 'image',
    step: 1,
    hasImages: true,
  },
  diff: {
    stateKey: 'share',
    step: 1,
    hasImages: false,
  },
  video: {
    stateKey: 'time',
    step: .1,
    hasImages: false,
  },
  audio: {
    stateKey: 'time',
    step: .1,
    hasImages: false,
  },
};

const MAX_SHARE = 100;

/** The path of an object that turns needs so many positions */
export const MIN_TURN_POSITIONS = 3;

/**
 * @param {WidgetData | undefined} data
 * @param {number} [duration] - of a video or a sound in seconds, only the running widget knows it
 * @returns {SpotAxis | null} null when the hotspots of the widget do not change with its state
 */
export function getSpotAxis(data, duration = Infinity) {
  // The hotspots of a YouTube video are on its cover
  if (!data || data.youtubeId || !Object.hasOwn(AXES, data.imsType)) {
    return null;
  }
  let axis = AXES[data.imsType];
  let count = getImageCount(data);
  let max = axis.stateKey === 'share' ? MAX_SHARE : Math.ceil(duration / axis.step) * axis.step;
  return {
    ...axis,
    max: axis.hasImages ? Math.max(0, count - 1) : max,
    isTurn: data.imsType === 'spinner' && data.isCycled !== false && count >= MIN_TURN_POSITIONS,
  };
}

/**
 * @param {number} value
 * @param {SpotAxis} axis
 * @returns {number} the nearest value that a hotspot can have a position at
 */
export function toAxisValue(value, { step, max }) {
  // Without the second rounding 3 steps of 0.1 are 0.30000000000000004
  let rounded = Math.round(Math.round(value / step) * step * 100) / 100;
  return Math.max(0, Math.min(max, rounded));
}

/** An image takes a part of the timeline, a moment is a point on it @param {SpotAxis} axis */
let getAxisLength = ({ max, hasImages }) => max + (hasImages ? 1 : 0);

/**
 * @param {number} value
 * @param {SpotAxis} axis
 * @returns {number} its place on the timeline from 0 to 1
 */
export let getValueShare = (value, axis) => (value + (axis.hasImages ? .5 : 0)) / getAxisLength(axis);

/**
 * @param {number} share
 * @param {SpotAxis} axis
 */
export let getShareValue = (share, axis) => toAxisValue(share * getAxisLength(axis) - (axis.hasImages ? .5 : 0), axis);

/**
 * @param {number} share
 * @param {0 | 1} side - start or end of a range, it is at the edge of its image
 * @param {SpotAxis} axis
 */
export let getEdgeValue = (share, side, axis) => toAxisValue(share * getAxisLength(axis) - (axis.hasImages ? side : 0), axis);

/**
 * @param {SpotRange} range
 * @param {SpotAxis} axis
 * @returns {{ start: number, size: number }} its place on the timeline from 0 to 1
 */
export function getRangeShares([start, end], axis) {
  let length = getAxisLength(axis);
  return {
    start: start / length,
    size: (end - start + (axis.hasImages ? 1 : 0)) / length,
  };
}
