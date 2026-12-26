import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { moveSpotsWithImages } from '../../src/iso/moveSpotsWithImages.js';
import { getEdgeValue, getShareValue, getSpotAxis, getValueShare } from '../../src/iso/spotAxis.js';
import { addPosition, createImsSpots, getSpotId, getSpotPath, movePosition, moveRangeEdge, removePosition, toggleVisibility } from '../../src/iso/spotTimeline.js';

/**
 * @param {string} imsType
 * @param {number} count
 * @returns {WidgetData}
 */
let createWidget = (imsType, count) => ({
  imsType,
  cdnIdList: Array.from({
    length: count,
  }, (_, index) => `image-${index}`),
});

const SPINNER = createWidget('spinner', 36);
const AXIS = getSpotAxis(SPINNER);

/** A point on an object that turns in front of the camera @param {number} frame */
function getTruePlace(frame) {
  let angle = 2 * Math.PI * frame / 36;
  let distance = 5 + Math.sin(angle);
  return {
    x: .5 + 1.5 * Math.cos(angle) / distance,
    y: .4 + .5 / distance,
  };
}

/**
 * @param {number[]} frames
 * @param {Partial<StorySpot>} [fields]
 * @returns {StorySpot}
 */
let createSpot = (frames, fields) => ({
  id: 'spot',
  label: 'Spot',
  positions: Object.fromEntries(frames.map((frame) => [frame, getTruePlace(frame)])),
  ...fields,
});

/**
 * @param {{ x: number, y: number }} a
 * @param {{ x: number, y: number }} b
 */
let getDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

describe('path of a hotspot', () => {
  it('goes through all positions', () => {
    for (let frames of [[4], [4, 20], [0, 9, 18], [3, 11, 17, 30], [0, 1, 2, 3, 4], [0, 7, 14, 21, 28, 35]]) {
      for (let movement of [undefined, /** @type {const} */ ('line')]) {
        let getPlace = getSpotPath(createSpot(frames, {
          movement,
        }), AXIS);
        frames.forEach((frame) => assert.ok(getDistance(getPlace(frame), getTruePlace(frame)) < .0002, `${frames} ${movement} ${frame}`));
      }
    }
  });

  it('follows the object between the positions, also over the end of the turn', () => {
    let getPlace = getSpotPath(createSpot([4, 11, 18, 25, 31]), AXIS);
    for (let frame = 0; frame < 36; frame++) {
      assert.ok(getDistance(getPlace(frame), getTruePlace(frame)) < .02, String(frame));
    }
  });

  it('stays near the picture when the positions are close to each other and not exact', () => {
    let spot = createSpot([0, 1, 2, 3, 4]);
    spot.positions[2].x += .01;
    let getPlace = getSpotPath(spot, AXIS);
    for (let frame = 0; frame < 36; frame++) {
      assert.ok(getDistance(getPlace(frame), {
        x: .5,
        y: .5,
      }) < 1, String(frame));
    }
  });

  it('is a turn only when the images are a turn', () => {
    assert.equal(getSpotAxis(createWidget('gallery', 36)).isTurn, false);
    assert.equal(getSpotAxis({
      ...SPINNER,
      isCycled: false,
    }).isTurn, false);
  });
});

describe('hotspots for IMS', () => {
  it('are one for each visible range', () => {
    let spots = createImsSpots(createSpot([0, 9, 18, 27], {
      scene: 'heat',
      ranges: [[0, 9], [14, 35]],
    }), AXIS);
    assert.deepEqual(spots.map(({ visible }) => visible.frame), [[0, 9], [14, 35]]);
    assert.deepEqual(spots.map(({ id }) => getSpotId(id)), ['spot', 'spot']);
    assert.equal(new Set(spots.map(({ id }) => id)).size, 2);
    assert.deepEqual(Object.keys(spots[0]).sort(), ['id', 'keyframes', 'label', 'visible']);
    assert.deepEqual(Object.keys(spots[0].keyframes).map(Number), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('have only the positions when the lines are straight', () => {
    let [spot] = createImsSpots(createSpot([0, 9, 18, 27], {
      movement: 'line',
    }), AXIS);
    assert.deepEqual(Object.keys(spot.keyframes), ['0', '9', '18', '27']);
    assert.equal(spot.visible, undefined);
    assert.equal(spot.movement, undefined);
  });

  it('keep their anchors', () => {
    let spot = {
      id: 'spot',
      anchor: {
        yaw: 1,
        pitch: 2,
      },
    };
    assert.deepEqual(createImsSpots(spot, null), [spot]);
  });
});

describe('visibility of a hotspot', () => {
  let spot = createSpot([0]);

  /**
   * @param {StorySpot['ranges']} ranges
   * @param {number} value
   */
  let toggle = (ranges, value) => toggleVisibility({
    ...spot,
    ranges,
  }, value, AXIS).ranges;

  it('changes from the current image to the next change', () => {
    assert.deepEqual(toggle(undefined, 10), [[0, 9]]);
    assert.deepEqual(toggle([[0, 9]], 14), [[0, 9], [14, 35]]);
    assert.deepEqual(toggle([[0, 9], [14, 35]], 20), [[0, 9], [14, 19]]);
    assert.deepEqual(toggle([[0, 9], [14, 35]], 12), [[0, 9], [12, 35]]);
    assert.equal(toggle([[0, 9], [14, 35]], 10), undefined);
    assert.deepEqual(toggle(undefined, 0), []);
    assert.equal(toggle([], 0), undefined);
  });

  it('has exact times in a video', () => {
    let axis = getSpotAxis({
      imsType: 'video',
    }, 12.48);
    let { ranges } = toggleVisibility(spot, .3, axis);
    assert.deepEqual(ranges, [[0, .2]]);
    assert.equal(toggleVisibility({
      ...spot,
      ranges,
    }, .3, axis).ranges, undefined);
  });

  it('changes at the dragged edge, and the ranges stay separate', () => {
    let gapped = {
      ...spot,
      ranges: /** @type {SpotRange[]} */ ([[0, 9], [14, 35]]),
    };
    assert.deepEqual(moveRangeEdge(gapped, 0, 1, 30, AXIS).ranges, [[0, 12], [14, 35]]);
    assert.deepEqual(moveRangeEdge(gapped, 1, 0, 3, AXIS).ranges, [[0, 9], [11, 35]]);
    assert.deepEqual(moveRangeEdge(gapped, 1, 1, 2, AXIS).ranges, [[0, 9], [14, 14]]);
    assert.equal(moveRangeEdge({
      ...spot,
      ranges: [[0, 9]],
    }, 0, 1, 40, AXIS).ranges, undefined);
  });
});

describe('positions of a hotspot', () => {
  it('are added, moved and removed, but one always stays', () => {
    let spot = createSpot([0, 9]);
    let place = {
      x: .1,
      y: .2,
    };
    assert.deepEqual(addPosition(spot, 9, place, AXIS).positions[9], place);
    assert.deepEqual(Object.keys(movePosition(spot, 9, 12, AXIS).positions), ['0', '12']);
    assert.equal(movePosition(spot, 9, 0, AXIS), null);
    assert.deepEqual(Object.keys(removePosition(spot, 0, AXIS).positions), ['9']);
    assert.equal(removePosition(createSpot([0]), 0, AXIS), null);
  });
});

describe('timeline', () => {
  it('gives the same values for the places that it shows', () => {
    let axes = [AXIS, getSpotAxis(createWidget('diff', 2)), getSpotAxis({
      imsType: 'video',
    }, 7.25)];
    for (let axis of axes) {
      for (let value = 0; value <= axis.max; value = Math.round((value + axis.step) * 10) / 10) {
        assert.equal(getShareValue(getValueShare(value, axis), axis), value);
      }
    }
    assert.equal(getEdgeValue(.5, 0, AXIS), 18);
    assert.equal(getEdgeValue(.5, 1, AXIS), 17);
  });
});

describe('hotspots of a changed widget', () => {
  /**
   * @param {string} imsType
   * @param {number[]} order - old positions of the images, -1 is a new image
   * @returns {[WidgetData, WidgetData]}
   */
  let createChange = (imsType, order) => {
    let widget = createWidget(imsType, 4);
    return [widget, {
      ...widget,
      cdnIdList: order.map((index, place) => widget.cdnIdList[index] || `new-${place}`),
    }];
  };

  it('stay with the images of a gallery', () => {
    let spot = createSpot([2], {
      ranges: [[1, 2]],
    });
    let [moved] = moveSpotsWithImages([spot], ...createChange('gallery', [2, 0, 3, 1]));
    assert.deepEqual(moved.ranges, [[0, 0], [3, 3]]);
    assert.deepEqual(moved.positions, {
      0: spot.positions[2],
    });
  });

  it('are visible in the new images between the old ones of a spinner', () => {
    let [moved] = moveSpotsWithImages([createSpot([1, 2], {
      ranges: [[1, 2]],
    })], ...createChange('spinner', [0, -1, 1, -1, 2, -1, 3]));
    assert.deepEqual(moved.ranges, [[2, 4]]);
    assert.deepEqual(Object.keys(moved.positions), ['2', '4']);
  });

  it('do not change when all images are new', () => {
    let spots = [createSpot([1])];
    assert.equal(moveSpotsWithImages(spots, ...createChange('spinner', [-1, -1, -1, -1])), spots);
  });
});
