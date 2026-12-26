import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getUploadPlan, withFreeNames } from '../../src/ui/uploadPlan.js';

/** @param {string} path */
let createSource = (path) => ({
  path,
  file: new File([], path.split('/').pop()),
});

/** @param {import('../../src/ui/uploadPlan.js').UploadFile[]} files */
let getPaths = (files) => files.map(({ imgPath }) => imgPath);

describe('getUploadPlan', () => {
  it('finds existing images, also with another case of letters', () => {
    let { newFiles, conflicts } = getUploadPlan(['new.png', 'Photo.PNG', 'day 1/a.png', 'day 2/a.png'].map(createSource), './store/', [
      './store/photo.png',
      './store/day 2/a.png',
      './a.png',
    ]);
    assert.deepEqual(getPaths(newFiles), ['./store/new.png', './store/day 1/a.png']);
    assert.deepEqual(getPaths(conflicts), ['./store/photo.png', './store/day 2/a.png']);
  });
});

describe('withFreeNames', () => {
  it('never gives a name that is already used', () => {
    let { conflicts } = getUploadPlan(['a.b.png', 'c.png'].map(createSource), './', ['./a.b.png', './A.B-2.png', './c.png']);
    assert.deepEqual(getPaths(withFreeNames([...conflicts, conflicts[1]], ['./a.b.png', './A.B-2.png', './c.png'])), ['./a.b-3.png', './c-2.png', './c-3.png']);
  });
});
