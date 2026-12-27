import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createVideoWidget } from '../../src/iso/createVideoWidget.js';

const CFG = {
  imgUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
  variants: ['320', '1600', '2560', 'max'],
};

const VIDEO_CFG = {
  variants: ['cover'],
  previewUrlTemplate: 'https://video.example.com/{UID}/preview.jpg',
  widgetFields: {
    youtubeId: '{UID}',
  },
};

const VIDEO = {
  cdnId: 'video-2',
  subtitles: {},
};

/**
 * @param {Partial<VideoDescriptor>} [video]
 * @param {Partial<CITConfig>} [cfg]
 */
let getWidget = (video, cfg) => createVideoWidget({
  ...VIDEO,
  ...video,
}, VIDEO_CFG, {
  ...CFG,
  ...cfg,
});

describe('createVideoWidget', () => {
  it('uses the cover from the collection in a size for a page', () => {
    let cover = {
      cdnId: 'cover',
    };
    let { imsType, youtubeId, coverUrl } = getWidget({
      cover,
    });
    assert.deepEqual([imsType, youtubeId, coverUrl], ['video', 'video-2', 'https://example.com/cover/1600']);
    assert.equal(getWidget({
      cover,
    }, {
      variants: ['320', '640'],
    }).coverUrl, 'https://example.com/cover/640');
  });

  it('uses the picture of the service without a cover, but not the one of an old video', () => {
    let posterUrl = 'https://video.example.com/video-2/large.jpg';
    assert.equal(getWidget({
      posterUrl,
    }).coverUrl, posterUrl);
    assert.equal(getWidget({
      posterUrl: 'https://video.example.com/video-1/large.jpg',
    }).coverUrl, 'https://video.example.com/video-2/preview.jpg');
  });
});
