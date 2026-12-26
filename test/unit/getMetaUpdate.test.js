import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getMetaUpdate } from '../../src/ui/getMetaUpdate.js';

/**
 * @param {string} alt
 * @param {string[]} [tags]
 */
let createImage = (alt, tags) => /** @type {CloudImageDescriptor} */ ({
  alt,
  tags,
});

let images = {
  'a.png': createImage('Pump', ['pump', 'hall']),
  'b.png': createImage('', ['hall']),
  'c.png': createImage(''),
};
let selection = Object.keys(images);

describe('getMetaUpdate', () => {
  it('adds and removes single tags without touching the others', () => {
    assert.deepEqual(getMetaUpdate(images, selection, {
      addedTags: ['new'],
      removedTags: ['hall'],
    }), {
      'a.png': {
        tags: ['pump', 'new'],
      },
      'b.png': {
        tags: ['new'],
      },
      'c.png': {
        tags: ['new'],
      },
    });
  });

  it('has only the images with other values', () => {
    assert.deepEqual(getMetaUpdate(images, selection, {
      addedTags: ['hall'],
    }), {
      'c.png': {
        tags: ['hall'],
      },
    });
    assert.deepEqual(getMetaUpdate(images, selection, {
      alt: 'Pump',
    }), {
      'b.png': {
        alt: 'Pump',
      },
      'c.png': {
        alt: 'Pump',
      },
    });
  });

  it('removes descriptions only if it is asked for', () => {
    assert.deepEqual(getMetaUpdate(images, ['a.png'], {}), {});
    assert.deepEqual(getMetaUpdate(images, selection, {
      alt: '',
    }), {
      'a.png': {
        alt: '',
      },
    });
  });
});
