import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EditHistory } from '../../src/ui/EditHistory.js';
import { getMovedOrder, orderImages, withCaption } from '../../src/ui/widgetImages.js';
import { getWidgetName } from '../../src/ui/widgetItems.js';

const PATHS = new Map([
  ['a', './store/a.png'],
  ['b', './store/shoe/b.png'],
  ['c', './store/shoe/c.png'],
  ['video-1', './cit-videos/tours/pump.mp4'],
]);

/** @param {Partial<WidgetData>} data */
let getName = (data) => getWidgetName({
  imsType: 'gallery',
  ...data,
}, PATHS, './store/');

describe('images of a widget', () => {
  let data = {
    imsType: 'gallery',
    cdnIdList: ['a', 'b', 'c'],
    captions: ['', 'Second'],
  };

  it('captions stay with their images', () => {
    let moved = orderImages(data, [1, 2, 0]);
    assert.deepEqual(moved.cdnIdList, ['b', 'c', 'a']);
    assert.deepEqual(moved.captions, ['Second']);
    assert.deepEqual(orderImages(data, [0, 2]).captions, []);
    assert.deepEqual(withCaption(data, 2, 'Third').captions, ['', 'Second', 'Third']);
    assert.deepEqual(data.captions, ['', 'Second']);
  });

  it('several images are moved together', () => {
    assert.deepEqual(getMovedOrder(5, new Set([3, 0]), 2), [1, 0, 3, 2, 4]);
    assert.deepEqual(getMovedOrder(3, new Set([0]), 3), [1, 2, 0]);
    assert.deepEqual(getMovedOrder(3, new Set([1]), 1), [0, 1, 2]);
  });

  it('the first frame stays in the range', () => {
    let spinner = {
      imsType: 'spinner',
      cdnIdList: ['a', 'b', 'c'],
      startFrame: 3,
    };
    assert.equal(orderImages(spinner, [0, 1]).startFrame, 1);
    assert.equal(orderImages(spinner, [2, 1, 0]).startFrame, 3);
  });
});

describe('name of a widget', () => {
  it('is taken from its images or its file', () => {
    assert.equal(getName({
      cdnIdList: ['b', 'c'],
    }), 'shoe');
    assert.equal(getName({
      cdnIdList: ['b'],
    }), 'b.png');
    assert.equal(getName({
      cdnIdList: ['unknown', 'a'],
    }), 'a.png');
    assert.equal(getName({
      srcList: ['https://example.com/my%20model.glb?v=1'],
    }), 'my model.glb');
    assert.equal(getName({
      imsType: 'video',
      youtubeId: 'video-1',
    }), 'pump.mp4');
    assert.equal(getName({}), 'Gallery');
  });
});

describe('EditHistory', () => {
  it('quick changes of one field are one step', () => {
    let history = new EditHistory();
    history.reset(0);
    history.add(1, 'speed');
    history.add(2, 'speed');
    history.add(3, 'zoom');
    assert.equal(history.step(-1), 2);
    assert.equal(history.step(-1), 0);
    assert.equal(history.canUndo, false);
    assert.equal(history.step(1), 2);
    history.add(4);
    assert.equal(history.canRedo, false);
  });
});
