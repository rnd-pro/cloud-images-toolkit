import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { changeLevel, getAutoLight, getLightCurve } from '../../src/ui/lightCurve.js';

const NAMES = ['brightness', 'contrast', 'highlights', 'shadows'];

/**
 * @param {number} from
 * @param {number} to
 * @returns {number[]} a histogram with equal numbers of pixels between two levels
 */
let getHistogram = (from, to) => Array.from({
  length: 256,
}, (_, index) => index >= from && index <= to ? 100 : 0);

describe('lightCurve', () => {
  it('does not change a picture without settings', () => {
    getLightCurve({}).forEach((level, index) => {
      assert.ok(Math.abs(level - index / 255) < 1e-6);
    });
  });

  it('never makes a lighter tone darker than a darker one', () => {
    for (let name of NAMES) {
      for (let other of NAMES) {
        for (let [value, otherValue] of [[100, 100], [100, -100], [-100, 100], [-100, -100]]) {
          let curve = getLightCurve({
            [other]: otherValue,
            [name]: value,
          });
          assert.ok(curve.every((level, index) => !index || level >= curve[index - 1] - 1e-6), `${name} ${value}, ${other} ${otherValue}`);
        }
      }
    }
  });

  it('changes dark tones with shadows and light tones with highlights', () => {
    let getChange = (/** @type {number} */ level, /** @type {ImageLight} */ light) => changeLevel(level, light) - level;
    assert.ok(getChange(.15, {
      shadows: 50,
    }) > .05);
    assert.ok(getChange(.85, {
      shadows: 50,
    }) < .005);
    assert.ok(getChange(.85, {
      highlights: -50,
    }) < -.05);
    assert.ok(getChange(.15, {
      highlights: -50,
    }) > -.005);
  });

  it('corrects a dark and a pale photo and leaves a balanced one', () => {
    let dark = getAutoLight(getHistogram(0, 100));
    assert.ok(dark.brightness > 20);
    let pale = getAutoLight(getHistogram(100, 170));
    assert.ok(pale.contrast > 20);
    getAutoLight(getHistogram(0, 255));
    assert.deepEqual(Object.values(getAutoLight(getHistogram(0, 255))).filter((value) => Math.abs(value) > 5), []);
  });
});
