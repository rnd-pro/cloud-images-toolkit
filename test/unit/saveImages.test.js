import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { saveImages } from '../../src/ui/saveImages.js';

const IMAGES = ['a.jpg', 'changed-1.jpg', 'broken.jpg', 'changed-2.jpg'].map((imgPath) => ({
  imgPath,
}));

/**
 * @param {boolean} isAgreed - to replace the local files
 * @param {AbortController} [stopping] - it is used after the first image
 */
async function save(isAgreed, stopping) {
  /** @type {Record<string, string>} */
  let states = {};
  /** @type {string[][]} */
  let questions = [];
  await saveImages(IMAGES, {
    limit: 1,
    signal: stopping?.signal,
    prepare: async ({ imgPath }) => async (isReplacing) => {
      stopping?.abort();
      if (imgPath.startsWith('broken')) {
        throw new Error('The CDN does not answer');
      }
      return {
        hasLocalChanges: imgPath.startsWith('changed') && !isReplacing,
      };
    },
    ask: async ({ pictures }) => {
      questions.push(pictures);
      return isAgreed;
    },
    onState: ({ imgPath }, state) => {
      states[imgPath] = state;
    },
  });
  return {
    states: Object.values(states),
    questions,
  };
}

describe('saving of several images', () => {
  it('asks once for all changed local files, and an error does not stop the others', async () => {
    let changed = [['changed-1.jpg', 'changed-2.jpg']];
    assert.deepEqual(await save(true), {
      states: ['done', 'done', 'failed', 'done'],
      questions: changed,
    });
    assert.deepEqual(await save(false), {
      states: ['done', 'failed', 'failed', 'failed'],
      questions: changed,
    });
  });

  it('finishes only the started images after a stop', async () => {
    assert.deepEqual(await save(true, new AbortController()), {
      states: ['done', 'waiting', 'waiting', 'waiting'],
      questions: [],
    });
  });
});
