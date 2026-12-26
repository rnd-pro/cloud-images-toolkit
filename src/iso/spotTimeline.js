import { MIN_TURN_POSITIONS } from './spotAxis.js';
import { createTurnPath } from './turnPath.js';

/** @typedef {import('./turnPath.js').SpotPosition} SpotPosition */
/** @typedef {{ x: number, y: number }} SpotPlace */
/** @typedef {Pick<StorySpot, 'positions' | 'ranges'>} SpotChanges */

/** @type {(value: number) => number} */
let roundPlace = (value) => Math.round(value * 10000) / 10000;

/** @type {(value: number) => number} */
let roundValue = (value) => Math.round(value * 100) / 100;

/**
 * @param {StorySpot} spot
 * @param {SpotAxis} axis
 * @returns {SpotPosition[]}
 */
export function getPositions({ positions = {} }, { max }) {
  let all = Object.entries(positions).map(([value, place]) => ({
    value: Number(value),
    ...place,
  })).sort((a, b) => a.value - b.value);
  // The widget could have more images before
  let inside = all.filter(({ value }) => value <= max);
  return inside.length ? inside : all.slice(0, 1).map((position) => ({
    ...position,
    value: max,
  }));
}

/**
 * @param {StorySpot} spot
 * @param {SpotAxis} axis
 * @returns {SpotRange[]} when the hotspot is visible
 */
export function getRanges({ ranges }, { max }) {
  return (ranges || [[0, max]]).filter(([start]) => start <= max).map(([start, end]) => [start, Math.min(end, max)]);
}

/**
 * @param {StorySpot} spot
 * @param {number} value
 */
export let isSpotVisible = ({ ranges }, value) => !ranges || ranges.some(([start, end]) => value >= start && value <= end);

/**
 * @param {SpotPosition[]} positions
 * @returns {(value: number) => SpotPlace}
 */
function createLinePath(positions) {
  return (value) => {
    let next = positions.find((position) => position.value >= value) || positions.at(-1);
    let last = positions.findLast((position) => position.value <= value) || positions[0];
    let part = next.value > last.value ? (value - last.value) / (next.value - last.value) : 0;
    return {
      x: last.x + (next.x - last.x) * part,
      y: last.y + (next.y - last.y) * part,
    };
  };
}

/**
 * @param {StorySpot} spot
 * @param {SpotAxis} axis
 * @returns {boolean} otherwise it moves in straight lines
 */
export let isTurning = (spot, axis) => axis.isTurn && spot.movement !== 'line' && getPositions(spot, axis).length >= MIN_TURN_POSITIONS;

/**
 * @param {StorySpot} spot
 * @param {SpotAxis} axis
 * @returns {(value: number) => SpotPlace}
 */
export function getSpotPath(spot, axis) {
  let positions = getPositions(spot, axis);
  let getPlace = isTurning(spot, axis) ? createTurnPath(positions, axis.max + 1) : createLinePath(positions);
  return (value) => {
    let { x, y } = getPlace(value);
    return {
      x: roundPlace(x),
      y: roundPlace(y),
    };
  };
}

/**
 * @param {StorySpot} spot
 * @param {SpotAxis} axis
 * @param {SpotRange} range
 * @returns {number[]} values where the direction of the path changes
 */
export function getPathValues(spot, axis, [start, end]) {
  return isTurning(spot, axis)
    ? Array.from({
      length: end - start + 1,
    }, (_, index) => start + index)
    : [...new Set([
      start,
      ...getPositions(spot, axis).map(({ value }) => value).filter((value) => value > start && value < end),
      end,
    ])];
}

/**
 * @param {StorySpot} spot
 * @param {SpotAxis} axis
 * @returns {SpotPlace[][]} the way of the hotspot while it is visible
 */
export function getSpotLines(spot, axis) {
  let getPlace = getSpotPath(spot, axis);
  let lines = getRanges(spot, axis).map((range) => getPathValues(spot, axis, range).map(getPlace));
  if (!spot.ranges && isTurning(spot, axis)) {
    lines[0].push(lines[0][0]);
  }
  return lines;
}

/**
 * IMS shows a hotspot in one range, so a hotspot with several ranges becomes several ones
 * @param {StorySpot} spot
 * @param {SpotAxis | null} axis
 * @returns {Record<string, any>[]} see the `hotspots` docs of IMS
 */
export function createImsSpots(spot, axis) {
  let { scene, positions, ranges, movement, isUnplaced, ...common } = spot;
  if (!axis || !positions) {
    return [common];
  }
  let getPlace = getSpotPath(spot, axis);
  let isMoving = getPositions(spot, axis).length > 1;
  let ownRanges = getRanges(spot, axis);
  return ownRanges.map((range, index) => ({
    ...common,
    ...ownRanges.length > 1 && {
      id: getPartId(spot.id, index),
    },
    ...isMoving ? {
      keyframes: Object.fromEntries((
        isTurning(spot, axis) ? getPathValues(spot, axis, range) : getPositions(spot, axis).map(({ value }) => value)
      ).map((value) => [value, getPlace(value)])),
    } : getPlace(0),
    ...ranges && {
      visible: {
        [axis.stateKey]: range,
      },
    },
  }));
}

/** @type {(spotId: string, index: number) => string} */
let getPartId = (spotId, index) => `${spotId}.${index + 1}`;

/**
 * @param {string} imsId
 * @returns {string} ID of the hotspot in the story, it has no dots
 */
export let getSpotId = (imsId) => imsId.split('.')[0];

/**
 * @param {SpotRange[]} ranges
 * @param {SpotAxis} axis
 * @returns {SpotRange[] | undefined} nothing for a hotspot that is always visible
 */
export function joinRanges(ranges, { max, step }) {
  /** @type {SpotRange[]} */
  let joined = [];
  for (let [start, end] of ranges.toSorted((a, b) => a[0] - b[0])) {
    let last = joined.at(-1);
    if (last && roundValue(last[1] + step) >= start) {
      last[1] = Math.max(last[1], end);
    } else {
      joined.push([start, end]);
    }
  }
  return joined[0]?.[0] === 0 && joined[0][1] === max ? undefined : joined;
}

/**
 * Hides or shows the hotspot from this value on, up to the next change
 * @param {StorySpot} spot
 * @param {number} value
 * @param {SpotAxis} axis
 * @returns {SpotChanges}
 */
export function toggleVisibility(spot, value, axis) {
  let ranges = getRanges(spot, axis);
  let index = ranges.findIndex(([start, end]) => value >= start && value <= end);
  if (index === -1) {
    let next = ranges.find(([start]) => start > value);
    ranges.push([value, next ? roundValue(next[0] - axis.step) : axis.max]);
  } else {
    let [start] = ranges[index];
    ranges.splice(index, 1, ...value > start ? [/** @type {SpotRange} */ ([start, roundValue(value - axis.step)])] : []);
  }
  return {
    ranges: joinRanges(ranges, axis),
  };
}

/**
 * @param {StorySpot} spot
 * @param {number} index - of the range
 * @param {0 | 1} side - its start or its end
 * @param {number} value
 * @param {SpotAxis} axis
 * @returns {SpotChanges} a gap to the next range always stays, so the ranges do not join while the edge is dragged
 */
export function moveRangeEdge(spot, index, side, value, axis) {
  let ranges = getRanges(spot, axis);
  let range = ranges[index];
  let gap = 2 * axis.step;
  let min = side ? range[0] : (ranges[index - 1]?.[1] ?? -gap) + gap;
  let max = side ? (ranges[index + 1]?.[0] ?? axis.max + gap) - gap : range[1];
  range[side] = roundValue(Math.max(min, Math.min(max, value)));
  return {
    ranges: joinRanges(ranges, axis),
  };
}

/**
 * @param {StorySpot} spot
 * @param {SpotAxis} axis
 * @returns {Record<string, SpotPlace>}
 */
let getPlaces = (spot, axis) => Object.fromEntries(getPositions(spot, axis).map(({ value, x, y }) => [value, {
  x,
  y,
}]));

/**
 * @param {StorySpot} spot
 * @param {number} value
 * @param {SpotPlace} place
 * @param {SpotAxis} axis
 * @returns {SpotChanges}
 */
export let addPosition = (spot, value, place, axis) => ({
  positions: {
    ...getPlaces(spot, axis),
    [value]: place,
  },
});

/**
 * @param {StorySpot} spot
 * @param {number} value
 * @param {SpotAxis} axis
 * @returns {SpotChanges | null} null when it has no other position
 */
export function removePosition(spot, value, axis) {
  let { [value]: removed, ...rest } = getPlaces(spot, axis);
  return removed && Object.keys(rest).length ? {
    positions: rest,
  } : null;
}

/**
 * @param {StorySpot} spot
 * @param {number} from
 * @param {number} to
 * @param {SpotAxis} axis
 * @returns {SpotChanges | null} null when there is another position
 */
export function movePosition(spot, from, to, axis) {
  let { [from]: moved, ...rest } = getPlaces(spot, axis);
  return moved && !rest[to] ? {
    positions: {
      ...rest,
      [to]: moved,
    },
  } : null;
}
