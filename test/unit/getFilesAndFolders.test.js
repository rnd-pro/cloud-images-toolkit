import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getFilesAndFolders } from '../../src/ui/getFilesAndFolders.js';

describe('getFilesAndFolders', () => {
  it('returns nothing for an empty collection', () => {
    assert.deepEqual(getFilesAndFolders([]), {
      files: [],
      folders: [],
    });
  });

  it('separates images of the folder from its subfolders', () => {
    let { files, folders } = getFilesAndFolders([
      './store/root.png',
      './store/photos/a.png',
      './store/photos/sub/b.png',
      './store/icons/c.png',
    ], './store/');
    assert.deepEqual(files, ['./store/root.png']);
    assert.deepEqual(folders, [
      {
        name: 'icons',
        path: './store/icons/',
        content: ['./store/icons/c.png'],
      },
      {
        name: 'photos',
        path: './store/photos/',
        content: ['./store/photos/a.png', './store/photos/sub/b.png'],
      },
    ]);
  });

  it('shows only the opened folder, not folders with a similar name', () => {
    let { files, folders } = getFilesAndFolders([
      './store/1/a.png',
      './store/11/b.png',
      './store/1/1/c.png',
    ], './store/1/');
    assert.deepEqual(files, ['./store/1/a.png']);
    assert.deepEqual(folders.map(({ path }) => path), ['./store/1/1/']);
  });

  it('sorts folders by their names with numbers', () => {
    let { folders } = getFilesAndFolders(['demo-tiles/a.png', 'demo/a.png', '10/a.png', '9/a.png']);
    assert.deepEqual(folders.map(({ name }) => name), ['9', '10', 'demo', 'demo-tiles']);
  });
});
