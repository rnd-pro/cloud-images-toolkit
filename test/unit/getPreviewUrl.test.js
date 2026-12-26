import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPreviewUrl } from '../../src/iso/getImgUrl.js';

describe('getPreviewUrl', () => {
  /**
   * @param {string[]} variants
   * @param {number} [minSize]
   */
  let getVariant = (variants, minSize) => getPreviewUrl({
    previewUrlTemplate: '{VARIANT}',
    variants,
  }, 'id', minSize);

  it('uses the original size only if it is requested', () => {
    let variants = ['max', '640', '320'];
    assert.equal(getVariant(variants), '320');
    assert.equal(getVariant(variants, 400), '640');
    assert.equal(getVariant(variants, 2000), '640');
    assert.equal(getVariant(variants, Infinity), 'max');
  });

  it('works for collections that have only sizes or only names', () => {
    assert.equal(getVariant(['320', '640'], Infinity), '640');
    assert.equal(getVariant(['small', 'public']), 'small');
    assert.equal(getVariant(['small', 'public'], 400), 'public');
  });
});
