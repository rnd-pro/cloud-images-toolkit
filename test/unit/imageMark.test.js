import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NO_EDITS, getChangedEdits } from '../../src/ui/imageEdits.js';
import { createPictureMark, createTextMark, getMarkBox, getMarkGuides, moveMark, resizeMark, setMarkSides, setRepeated } from '../../src/ui/imageMark.js';

const WIDE = {
  width: 2000,
  height: 1000,
};

const TALL = {
  width: 600,
  height: 1200,
};

/** A logo that is twice as wide as high */
const RATIO = 2;

const REACH = 10;

/** @param {import('../../src/ui/renderLight.js').Area} box */
let getEnds = ({ left, top, width, height }) => ({
  right: left + width,
  bottom: top + height,
});

/**
 * @param {number} actual
 * @param {number} expected
 */
let assertNear = (actual, expected) => assert.ok(Math.abs(actual - expected) < .5, `${actual} is not ${expected}`);

describe('Watermark', () => {
  it('keeps its corner and its share of the width in pictures of other sizes', () => {
    let mark = createPictureMark('logo');
    for (let size of [WIDE, TALL]) {
      let box = getMarkBox(mark, RATIO, size);
      let { right, bottom } = getEnds(box);
      assertNear(box.width, size.width * .16);
      assertNear(size.width - right, size.width * .035);
      assertNear(size.height - bottom, size.width * .035);
    }
  });

  it('is never larger than the picture', () => {
    let mark = {
      ...createTextMark('A long text'),
      size: 30,
    };
    assert.deepEqual(getMarkBox(mark, 8, TALL), {
      left: 0,
      top: TALL.height - 75 - 21,
      width: 600,
      height: 75,
    });
  });

  it('is moved to any place, and snaps to the margins and the middle', () => {
    let mark = createPictureMark('logo');
    let start = getMarkBox(mark, RATIO, WIDE);
    let free = moveMark(mark, RATIO, WIDE, {
      x: -1200,
      y: -100,
    }, REACH);
    let box = getMarkBox(free, RATIO, WIDE);
    assertNear(box.left, start.left - 1200);
    assertNear(box.top, start.top - 100);
    assert.equal(free.sideX, -1);
    assert.deepEqual(getMarkGuides(free, WIDE), {
      x: null,
      y: null,
    });

    let snapped = moveMark(mark, RATIO, WIDE, {
      x: 1000 - start.left - start.width / 2 + 6,
      y: 70 - start.top - 6,
    }, REACH);
    assert.deepEqual(snapped, setMarkSides(mark, 0, -1));
    assert.deepEqual(getMarkGuides(snapped, WIDE), {
      x: 1000,
      y: 70,
    });
  });

  it('can not be moved out of the picture', () => {
    let mark = moveMark(createPictureMark('logo'), RATIO, WIDE, {
      x: 5000,
      y: 5000,
    }, REACH);
    assert.deepEqual(getEnds(getMarkBox(mark, RATIO, WIDE)), {
      right: WIDE.width,
      bottom: WIDE.height,
    });
  });

  it('keeps the opposite corner while it is resized', () => {
    let mark = setMarkSides(createPictureMark('logo'), -1, -1);
    let before = getMarkBox(mark, RATIO, WIDE);
    let larger = getMarkBox(resizeMark(mark, RATIO, WIDE, {
      x: 1,
      y: 1,
    }, {
      x: 200,
      y: 100,
    }), RATIO, WIDE);
    assertNear(larger.left, before.left);
    assertNear(larger.top, before.top);
    assertNear(larger.width, before.width + 200);

    let smaller = getMarkBox(resizeMark(mark, RATIO, WIDE, {
      x: -1,
      y: -1,
    }, {
      x: 100,
      y: 50,
    }), RATIO, WIDE);
    assertNear(getEnds(smaller).right, getEnds(before).right);
    assertNear(getEnds(smaller).bottom, getEnds(before).bottom);
    assertNear(smaller.width, before.width - 100);
  });

  it('stays in the middle while it is resized there', () => {
    let mark = resizeMark(setMarkSides(createPictureMark('logo'), 0, 0), RATIO, WIDE, {
      x: 1,
      y: 1,
    }, {
      x: 100,
      y: 50,
    });
    let { left, width } = getMarkBox(mark, RATIO, WIDE);
    assertNear(width, 320 + 200);
    assertNear(left + width / 2, WIDE.width / 2);
    assert.deepEqual([mark.sideX, mark.sideY], [0, 0]);
  });

  it('is almost transparent when it is repeated, if the opacity is not chosen by hand', () => {
    let mark = createTextMark('Text');
    assert.equal(setRepeated(mark, true).opacity, 30);
    assert.deepEqual(setRepeated(setRepeated(mark, true), false), mark);
    let chosen = {
      ...mark,
      opacity: 55,
    };
    assert.equal(setRepeated(chosen, true).opacity, 55);
  });

  it('is not saved without a text', () => {
    let edits = {
      ...NO_EDITS,
      mark: createTextMark(''),
    };
    assert.deepEqual(getChangedEdits(edits), {});
    edits.mark = createTextMark('Text');
    assert.deepEqual(getChangedEdits(edits), {
      mark: edits.mark,
    });
  });
});
