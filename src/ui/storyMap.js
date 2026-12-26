import { getSpotAxis } from '../iso/spotAxis.js';
import { getSpotPath, isSpotVisible } from '../iso/spotTimeline.js';
import { getSceneColumns } from '../iso/storyProblems.js';

/** @typedef {{ x: number, y: number }} Point */

/**
 * A hotspot that opens another scene
 * @typedef {Object} MapLine
 * @property {string} from
 * @property {string} to
 * @property {string} spotId
 * @property {string} path
 * @property {string} arrow
 */

/** In pixels, the text is under the picture */
export const CARD = {
  width: 116,
  height: 117,
  edge: 4,
  pictureWidth: 108,
  pictureHeight: 76,
};

const GAP = {
  x: 40,
  y: 24,
};

/** For the title over the scenes without a way */
const LOST_GAP = 40;

/** How far a line between two scenes of one column goes to the side */
const LOOP_SIZE = 34;

const MIN_BEND = 26;

const ARROW = {
  x: 6,
  y: 4,
};

/**
 * @param {Story} story
 */
function placeScenes(story) {
  let { columns, lost } = getSceneColumns(story);
  let stepX = CARD.width + GAP.x;
  let stepY = CARD.height + GAP.y;
  let rowCount = Math.max(1, ...columns.map(({ length }) => length));
  let columnCount = Math.max(columns.length, lost.length);
  let lostTop = rowCount * stepY - GAP.y + LOST_GAP;
  /** @type {Map<string, Point>} */
  let places = new Map([
    ...columns.flatMap((column, x) => column.map(({ id }, y) => /** @type {const} */ ([id, {
      x: x * stepX,
      y: (y + (rowCount - column.length) / 2) * stepY,
    }]))),
    ...lost.map(({ id }, x) => /** @type {const} */ ([id, {
      x: x * stepX,
      y: lostTop,
    }])),
  ]);
  return {
    places,
    // A line in the last column goes out of it
    width: columnCount * stepX - GAP.x + LOOP_SIZE,
    height: lost.length ? lostTop + CARD.height : rowCount * stepY - GAP.y,
    lostTop,
    lostCount: lost.length,
  };
}

/**
 * @param {Point} start
 * @param {Point} end
 * @param {-1 | 1} startSide - 1 is the right side of the card
 * @param {-1 | 1} endSide
 */
export function getLinePath(start, end, startSide, endSide) {
  let bend = startSide === endSide ? LOOP_SIZE : Math.max(MIN_BEND, Math.abs(end.x - start.x) / 2);
  return `M${start.x} ${start.y}C${start.x + bend * startSide} ${start.y} ${end.x + bend * endSide} ${end.y} ${end.x} ${end.y}`;
}

/**
 * Lines leave a scene at the side of their targets, and the ends at one side do not cover each other
 * @param {Story} story
 * @param {Map<string, Point>} places
 * @returns {MapLine[]}
 */
function connectScenes({ scenes }, places) {
  let links = scenes.flatMap(({ id: from, spots }) => {
    return spots.filter(({ scene }) => scene !== from && places.has(scene)).map(({ id: spotId, scene: to }) => {
      let distance = places.get(to).x - places.get(from).x;
      return {
        from,
        to,
        spotId,
        startSide: /** @type {-1 | 1} */ (distance < 0 ? -1 : 1),
        endSide: /** @type {-1 | 1} */ (distance > 0 ? -1 : 1),
      };
    });
  });

  /** @type {Map<string, { link: typeof links[number], y: number }[]>} */
  let sides = new Map();
  let getSide = (/** @type {string} */ sceneId, /** @type {number} */ side) => {
    let key = `${side} ${sceneId}`;
    return sides.get(key) || sides.set(key, []).get(key);
  };
  links.forEach((link) => {
    getSide(link.from, link.startSide).push({
      link,
      y: places.get(link.to).y,
    });
    getSide(link.to, link.endSide).push({
      link,
      y: places.get(link.from).y,
    });
  });
  sides.forEach((ends) => ends.sort((a, b) => a.y - b.y));

  /** @type {(sceneId: string, side: -1 | 1, link: typeof links[number]) => Point} */
  let getEnd = (sceneId, side, link) => {
    let ends = getSide(sceneId, side);
    let index = ends.findIndex((end) => end.link === link);
    let { x, y } = places.get(sceneId);
    return {
      x: side > 0 ? x + CARD.width : x,
      y: y + CARD.edge + CARD.pictureHeight * (index + 1) / (ends.length + 1),
    };
  };

  return links.map((link) => {
    let { from, to, spotId, startSide, endSide } = link;
    let end = getEnd(to, endSide, link);
    let arrowX = end.x + ARROW.x * endSide;
    return {
      from,
      to,
      spotId,
      path: getLinePath(getEnd(from, startSide, link), end, startSide, endSide),
      arrow: `M${arrowX} ${end.y - ARROW.y}L${end.x} ${end.y}L${arrowX} ${end.y + ARROW.y}`,
    };
  });
}

/** @param {Story} story */
export function createStoryMap(story) {
  let { places, ...size } = placeScenes(story);
  return {
    ...size,
    places,
    lines: connectScenes(story, places),
  };
}

/**
 * @param {StorySpot} spot
 * @param {WidgetData} data
 * @returns {Point | null} place in the first picture of the widget, null when it is not known or the hotspot is not in this picture
 */
export function getPicturePlace(spot, data) {
  let { anchor, positions, x, y } = spot;
  let axis = getSpotAxis(data);
  if (axis && positions) {
    let start = axis.hasImages ? Math.max(0, (data.startFrame || 1) - 1) : 0;
    // The comparison starts with its first picture
    let value = axis.stateKey === 'share' ? axis.max : start;
    return isSpotVisible(spot, value) ? getSpotPath(spot, axis)(value) : null;
  }
  if (anchor) {
    return Object.hasOwn(anchor, 'yaw') ? {
      x: (anchor.yaw / 360 + 1.5) % 1,
      y: .5 - anchor.pitch / 180,
    } : null;
  }
  return x === undefined ? null : {
    x,
    y,
  };
}
