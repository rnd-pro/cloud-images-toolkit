import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getParts } from '../../src/ui/renderLight.js';

describe('renderLight', () => {
  it('uses each pixel of a large picture once, and only far from the edges of a part', () => {
    for (let reach of [0, 1, 64, 200, 590]) {
      for (let length of [1, 2048, 2049, 2200, 4000, 6000, 16384]) {
        let parts = getParts(length, reach);
        let place = 0;
        parts.forEach(({ start, length: size, from, to }) => {
          assert.ok(size <= 2048 && start + size <= length);
          assert.equal(from, place);
          assert.ok(to > from);
          assert.ok(!start || from - start >= reach);
          assert.ok(start + size === length || start + size - to >= reach);
          place = to;
        });
        assert.equal(place, length);
      }
    }
  });
});
