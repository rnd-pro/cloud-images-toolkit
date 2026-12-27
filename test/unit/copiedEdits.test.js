import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fitRatio, getEditedParts, getFirstParts, pasteEdits } from '../../src/ui/copiedEdits.js';
import { NO_EDITS, getResultArea, setRatio } from '../../src/ui/imageEdits.js';

/** @type {ImageMark} */
const MARK = {
  text: 'ACME',
  font: 'sans',
  color: '#ffffff',
  size: 10,
  opacity: 80,
  sideX: 1,
  sideY: 1,
  x: 3,
  y: 3,
};

const COPIED = {
  ...NO_EDITS,
  angle: 5,
  light: {
    contrast: 20,
  },
  mark: MARK,
  quality: 60,
};

describe('copied edits', () => {
  it('replace the chosen parts, the other edits of the image stay', () => {
    let edits = {
      ...NO_EDITS,
      turns: 1,
      light: {
        warmth: 10,
      },
      quality: 80,
    };
    assert.deepEqual(pasteEdits(edits, COPIED, ['light', 'mark']), {
      ...edits,
      light: COPIED.light,
      mark: MARK,
    });
    assert.deepEqual(pasteEdits(edits, COPIED, ['crop']), {
      ...edits,
      turns: 0,
      angle: 5,
    });
  });

  it('have only the parts that are changed, the crop is not chosen at first', () => {
    assert.deepEqual(getEditedParts(COPIED), ['crop', 'light', 'mark']);
    assert.deepEqual(getFirstParts(COPIED), ['light', 'mark']);
    assert.deepEqual(getFirstParts({
      ...NO_EDITS,
      isMirrored: true,
    }), ['crop']);
  });

  it('keep the proportions of the frame in another picture', () => {
    let copied = setRatio(NO_EDITS, {
      width: 4000,
      height: 3000,
    }, '1:1');
    let tall = {
      width: 1000,
      height: 2500,
    };
    let { width, height } = getResultArea(fitRatio(copied, tall), tall);
    assert.equal(width, height);
  });
});
