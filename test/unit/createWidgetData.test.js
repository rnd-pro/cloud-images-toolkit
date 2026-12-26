import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createWidgetData } from '../../src/iso/createWidgetData.js';

const CFG = {
  imgUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
  variants: ['1024', '320', 'max'],
};

describe('createWidgetData', () => {
  it('uses the images and sizes of the collection', () => {
    let data = createWidgetData('gallery', CFG, ['a', 'b']);
    assert.equal(data.imsType, 'gallery');
    assert.equal(data.urlTemplate, CFG.imgUrlTemplate);
    assert.deepEqual(data.variants, ['1024', '320']);
    assert.deepEqual(data.cdnIdList, ['a', 'b']);
    assert.equal(Object.hasOwn(createWidgetData('map', CFG, ['a']), 'cdnIdList'), false);
  });

  it('asks for the largest image only by a name that the URL template supports', () => {
    /** @param {Partial<CITConfig>} [cfg] */
    let getMaxVariant = (cfg) => createWidgetData('pano', {
      ...CFG,
      ...cfg,
    }, ['a']).maxVariantName;

    assert.equal(getMaxVariant(), 'max');
    assert.equal(getMaxVariant({
      variants: ['1024', '320'],
    }), '1024');
    assert.equal(getMaxVariant({
      variants: ['public'],
    }), 'public');
    // Cloudinary, ImageKit and Bunny.net have a separate URL for the original size
    assert.equal(getMaxVariant({
      originalUrlTemplate: 'https://example.com/{UID}',
    }), '1024');
  });
});
