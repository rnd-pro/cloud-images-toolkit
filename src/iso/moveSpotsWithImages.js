import { getSpotAxis } from './spotAxis.js';
import { getPositions, getRanges, joinRanges } from './spotTimeline.js';
import { getImageListName } from './widgetImageList.js';

/**
 * Hotspots stay with their images when the images are moved, added or removed in the widget
 * @param {StorySpot[]} spots
 * @param {WidgetData} oldWidget
 * @param {WidgetData} newWidget
 * @returns {StorySpot[]}
 */
export function moveSpotsWithImages(spots, oldWidget, newWidget) {
  let axis = getSpotAxis(oldWidget);
  let newAxis = getSpotAxis(newWidget);
  /** @type {string[]} */
  let oldImages = oldWidget[getImageListName(oldWidget)] || [];
  /** @type {string[]} */
  let newImages = newWidget[getImageListName(newWidget)] || [];
  let isSame = oldImages.length === newImages.length && oldImages.every((image, index) => image === newImages[index]);
  // All images can be replaced, for example by photos of the same object
  if (!axis?.hasImages || !newAxis || isSame || !oldImages.some((image) => newImages.includes(image))) {
    return spots;
  }
  /** @type {(index: number) => number} */
  let getNewIndex = (index) => newImages.indexOf(oldImages[index]);

  /**
   * @param {SpotRange} range
   * @returns {SpotRange[]}
   */
  let moveRange = ([start, end]) => {
    let indexes = oldImages.slice(start, end + 1).map((_, index) => getNewIndex(start + index)).filter((index) => index !== -1);
    if (oldWidget.imsType === 'gallery') {
      return indexes.map((index) => [index, index]);
    }
    // New images between the old ones show the same object
    return indexes.length ? [[Math.min(...indexes), Math.max(...indexes)]] : [];
  };

  return spots.map((spot) => {
    if (!spot.positions) {
      return spot;
    }
    let { ranges, ...rest } = spot;
    let positions = getPositions(spot, axis).map(({ value, x, y }) => [getNewIndex(value), {
      x,
      y,
    }]).filter(([index]) => index !== -1);
    let newRanges = ranges && joinRanges(getRanges(spot, axis).flatMap(moveRange), newAxis);
    return {
      ...rest,
      positions: positions.length ? Object.fromEntries(positions) : spot.positions,
      ...newRanges && {
        ranges: newRanges,
      },
    };
  });
}

export default moveSpotsWithImages;
