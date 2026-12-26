import { getSpotAxis } from './spotAxis.js';
import { addPosition, joinRanges } from './spotTimeline.js';

/** Fields that the anchors of the widgets always have */
const ANCHOR_FIELDS = {
  pano: 'yaw',
  model: 'point',
  map: 'lat',
};

/** Hotspots without a place must not cover each other */
const WAITING_PLACES = [.5, .6, .4, .7, .3, .8, .2, .9, .1];

/**
 * @param {SpotAxis | null} axis
 * @param {number} value - state of the widget that shows the place
 * @param {{ x: number, y: number }} place
 * @returns {Partial<StorySpot>} fields of a new hotspot
 */
export function createSpotPlace(axis, value, place) {
  return axis ? {
    ...addPosition({
      id: '',
    }, value, place, axis),
    // Images of a gallery show different things
    ...axis.stateKey === 'image' && {
      ranges: joinRanges([[value, value]], axis),
    },
  } : place;
}

/**
 * @param {StorySpot[]} spots - the other hotspots of the scene
 * @param {WidgetData} data
 * @returns {Partial<StorySpot>} a place in the middle of the picture, until the hotspot gets its own one
 */
export function createWaitingPlace(spots, data) {
  let usedPlaces = spots.filter(({ isUnplaced }) => isUnplaced).map(({ positions, y }) => positions?.[0]?.y ?? y);
  return {
    ...createSpotPlace(getSpotAxis(data), 0, {
      x: .5,
      y: WAITING_PLACES.find((y) => !usedPlaces.includes(y)) ?? WAITING_PLACES[0],
    }),
    isUnplaced: true,
  };
}

/**
 * @param {StorySpot} spot
 * @param {WidgetData} data
 */
export function hasPlaceIn({ positions, anchor }, data) {
  if (getSpotAxis(data)) {
    return Boolean(positions);
  }
  return anchor ? Object.hasOwn(anchor, ANCHOR_FIELDS[data.imsType]) : !positions;
}

/**
 * The scene gets another widget. A place in a panorama means nothing in a spinner
 * @param {StorySpot[]} spots
 * @param {WidgetData} data
 * @returns {StorySpot[]}
 */
export function fitSpots(spots, data) {
  /** @type {StorySpot[]} */
  let fitted = [];
  for (let spot of spots) {
    let { positions, ranges, movement, anchor, x, y, ...rest } = spot;
    fitted.push(hasPlaceIn(spot, data) ? spot : {
      ...rest,
      ...createWaitingPlace(fitted, data),
    });
  }
  return fitted;
}
