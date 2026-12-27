import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getCoverTarget } from '../../src/ui/getCoverTarget.js';

/**
 * @param {string} oldCover
 * @param {Record<string, any>} [videos]
 */
let getTarget = (oldCover, videos = {}) => {
  let { coverPath, isReplacing } = getCoverTarget({
    videos: {
      './videos/day 1/a.mp4': /** @type {any} */ ({
        cover: oldCover && {
          imgPath: oldCover,
        },
      }),
      ...videos,
    },
    imgPath: './videos/day 1/a.mp4',
    images: /** @type {any} */ (Object.fromEntries([
      './store/covers/day 1/a.jpg',
      './store/covers/day 1/a-2.jpg',
      './store/hall.jpg',
      oldCover,
    ].map((path) => [path, {}]))),
    folder: './store/covers/',
    videoFolder: './videos/',
    type: 'jpg',
  });
  return [coverPath, isReplacing];
};

const FREE_PLACE = ['./store/covers/day 1/a-3.jpg', false];

describe('place for the cover of a video', () => {
  it('is the old cover of the same video', () => {
    assert.deepEqual(getTarget('./store/covers/day 1/a.jpg'), ['./store/covers/day 1/a.jpg', true]);
    assert.deepEqual(getTarget('./store/covers/day 1/a-2.jpg'), ['./store/covers/day 1/a-2.jpg', true]);
  });

  it('is never another image', () => {
    ['', './store/hall.jpg', './store/covers/day 1/a.png', './store/covers/day 1/a-b.jpg', './store/covers/a.jpg'].forEach((oldCover) => {
      assert.deepEqual(getTarget(oldCover), FREE_PLACE, oldCover);
    });
    assert.deepEqual(getTarget('./store/covers/day 1/a.jpg', {
      './videos/b.mp4': {
        cover: {
          imgPath: './store/covers/day 1/a.jpg',
        },
      },
    }), FREE_PLACE);
  });
});
