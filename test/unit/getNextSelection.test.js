import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getNextSelection } from '../../src/ui/getNextSelection.js';

/**
 * @param {string} id
 * @param {string[]} [content]
 */
let createItem = (id, content) => ({
  id,
  name: id,
  isFolder: Boolean(content),
  content: content || [id],
  newPaths: [],
});

let items = [
  createItem('shoe/', ['shoe/1.png', 'shoe/2.png']),
  createItem('a.png'),
  createItem('b.png'),
  createItem('c.png'),
];

/**
 * @param {string[]} selection
 * @param {number} index
 * @param {{ shiftKey?: boolean, metaKey?: boolean, ctrlKey?: boolean }} [keys]
 * @param {number} [anchorIndex]
 */
let click = (selection, index, keys, anchorIndex = index) => getNextSelection({
  items,
  selection,
  index,
  anchorIndex,
  keys: {
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    ...keys,
  },
});

describe('getNextSelection', () => {
  it('replaces the selection with the clicked item', () => {
    assert.deepEqual(click(['a.png', 'b.png'], 3), ['c.png']);
    assert.deepEqual(click(['a.png', 'b.png'], 1), ['a.png']);
    assert.deepEqual(click(['a.png'], 0), ['shoe/1.png', 'shoe/2.png']);
  });

  it('adds and removes one item with Cmd or Ctrl', () => {
    assert.deepEqual(click(['a.png'], 2, { metaKey: true }), ['a.png', 'b.png']);
    assert.deepEqual(click(['a.png', 'b.png'], 1, { ctrlKey: true }), ['b.png']);
  });

  it('completes a partly selected folder before removing it', () => {
    let selection = click(['shoe/1.png', 'a.png'], 0, { metaKey: true });
    assert.deepEqual(selection.toSorted(), ['a.png', 'shoe/1.png', 'shoe/2.png']);
    assert.deepEqual(click(selection, 0, { metaKey: true }), ['a.png']);
  });

  it('selects a range in both directions with Shift', () => {
    assert.deepEqual(click(['c.png'], 2, { shiftKey: true }, 0), ['shoe/1.png', 'shoe/2.png', 'a.png', 'b.png']);
    assert.deepEqual(click(['shoe/1.png'], 1, { shiftKey: true }, 3), ['a.png', 'b.png', 'c.png']);
  });
});
