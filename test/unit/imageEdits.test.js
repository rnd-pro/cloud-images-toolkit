import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NO_EDITS,
  getChangedEdits,
  getFrame,
  getFullEdits,
  getResultArea,
  getTurnedSize,
  mirror,
  moveFrame,
  resizeFrame,
  rotatePoint,
  setLight,
  setRatio,
  swapSides,
  turn,
} from '../../src/ui/imageEdits.js';

/** @typedef {import('../../src/ui/imageEdits.js').FullEdits} FullEdits */

const SOURCE = {
  width: 4000,
  height: 3000,
};

const CROP = {
  x: .3,
  y: .4,
  width: .2,
  height: .5,
};

/** @param {Partial<FullEdits>} [edits] */
let getEdits = (edits) => ({
  ...NO_EDITS,
  ...edits,
});

/** @param {FullEdits} edits */
let getRoundFrame = (edits) => Object.values(getFrame(edits, SOURCE)).map(Math.round);

/**
 * @param {FullEdits} edits
 * @returns {number} how far the corners of the frame are outside of the picture, in pixels
 */
function getOverflow(edits) {
  let size = getTurnedSize(edits, SOURCE);
  let { x, y, width, height } = getFrame(edits, SOURCE);
  return Math.max(...[-1, 1].flatMap((right) => [-1, 1].flatMap((bottom) => {
    let corner = rotatePoint({
      x: x + right * width / 2,
      y: y + bottom * height / 2,
    }, -edits.angle);
    return [
      Math.abs(corner.x) - size.width / 2,
      Math.abs(corner.y) - size.height / 2,
    ];
  })));
}

describe('imageEdits', () => {
  it('saves only the changed light and color', () => {
    let edits = setLight(getFullEdits(), {
      shadows: 20,
      brightness: 10,
      blur: 0,
    });
    assert.deepEqual(getChangedEdits(edits), {
      light: {
        brightness: 10,
        shadows: 20,
      },
    });
    assert.deepEqual(getChangedEdits(setLight(edits, {
      brightness: 0,
      shadows: 0,
    })), {});
  });

  it('saves only the changed settings', () => {
    assert.deepEqual(getChangedEdits(NO_EDITS), {});
    let edits = getEdits({
      turns: 1,
      crop: CROP,
    });
    assert.deepEqual(getChangedEdits(edits), {
      turns: 1,
      crop: CROP,
    });
    assert.deepEqual(getFullEdits({
      source: 'id',
      ...getChangedEdits(edits),
    }), edits);
    assert.deepEqual(getFullEdits(), NO_EDITS);
  });

  it('returns to the start after four turns and after two mirrors', () => {
    let edits = getEdits({
      angle: 7,
      crop: CROP,
      ratio: '16:9',
    });
    let turned = turn(edits, 1);
    assert.equal(turned.ratio, '9:16');
    assert.deepEqual(getTurnedSize(turned, SOURCE), {
      width: 3000,
      height: 4000,
    });
    assert.deepEqual(getChangedEdits(turn(turned, -1)), getChangedEdits(edits));
    assert.deepEqual(getChangedEdits(turn(turn(turn(turned, 1), 1), 1)), getChangedEdits(edits));
    assert.deepEqual(getChangedEdits(mirror(mirror(turned))), getChangedEdits(turned));
  });

  it('keeps the same part of the picture in the frame when it is turned', () => {
    // The left top quarter goes to the right top corner
    let edits = turn(getEdits({
      crop: {
        x: .25,
        y: .25,
        width: .5,
        height: .5,
      },
    }), 1);
    assert.deepEqual(getResultArea(edits, SOURCE), {
      left: 1500,
      top: 0,
      width: 1500,
      height: 2000,
    });
  });

  it('has no empty corners at any angle', () => {
    for (let angle = -45; angle <= 45; angle += 7.5) {
      for (let crop of [NO_EDITS.crop, CROP]) {
        let edits = getEdits({
          angle,
          crop,
        });
        assert.ok(getOverflow(edits) < .01, `${angle}`);
        let moved = moveFrame(edits, SOURCE, {
          x: 5000,
          y: -900,
        });
        assert.ok(getOverflow(moved) < .01, `moved at ${angle}`);
        assert.equal(Math.round(getFrame(moved, SOURCE).width), Math.round(getFrame(edits, SOURCE).width));
        for (let ratio of ['', '1:1', '9:16']) {
          let resized = resizeFrame(setRatio(edits, SOURCE, ratio), SOURCE, {
            x: 1,
            y: 1,
          }, {
            x: 5000,
            y: 300,
          });
          assert.ok(getOverflow(resized) < .01, `resized at ${angle}, ${ratio}`);
        }
      }
    }
  });

  it('returns the whole frame when the picture is straight again', () => {
    let edits = getEdits({
      angle: 10,
    });
    assert.ok(getFrame(edits, SOURCE).width < 3500);
    assert.deepEqual(getRoundFrame({
      ...edits,
      angle: 0,
    }), [0, 0, 4000, 3000]);
  });

  it('moves only the dragged side of the frame', () => {
    let edits = getEdits({
      crop: {
        x: .5,
        y: .5,
        width: .5,
        height: .5,
      },
    });
    assert.deepEqual(getRoundFrame(resizeFrame(edits, SOURCE, {
      x: 1,
      y: 0,
    }, {
      x: 100,
      y: 700,
    })), [50, 0, 2100, 1500]);
    assert.deepEqual(getRoundFrame(resizeFrame(edits, SOURCE, {
      x: -1,
      y: -1,
    }, {
      x: 100,
      y: 50,
    })), [50, 25, 1900, 1450]);
    // It stops at the edge of the picture and at the smallest size
    assert.deepEqual(getRoundFrame(resizeFrame(edits, SOURCE, {
      x: 1,
      y: 1,
    }, {
      x: 9000,
      y: -9000,
    })), [500, -742, 3000, 16]);
  });

  it('keeps the proportions of the frame', () => {
    let wide = setRatio(NO_EDITS, SOURCE, '16:9');
    assert.deepEqual(getRoundFrame(wide), [0, 0, 4000, 2250]);
    assert.deepEqual(getRoundFrame(swapSides(wide, SOURCE)), [0, 0, 1688, 3000]);
    assert.deepEqual(getRoundFrame(setRatio(wide, SOURCE, '4000:3000')), [0, 0, 4000, 3000]);
    let resized = getFrame(resizeFrame(setRatio(NO_EDITS, SOURCE, '1:1'), SOURCE, {
      x: 1,
      y: 1,
    }, {
      x: -1000,
      y: -200,
    }), SOURCE);
    assert.deepEqual([resized.width, resized.height].map(Math.round), [2800, 2800]);
  });
});
