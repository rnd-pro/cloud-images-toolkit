import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createStory, getSpotInfo } from '../../src/node/mcp/storyInput.js';

/**
 * @param {Partial<WidgetData>} data
 * @returns {Record<string, WidgetFile>}
 */
let createWidgets = (data) => ({
  hash: {
    date: '',
    data: {
      imsType: 'gallery',
      cdnIdList: Array(4).fill('image'),
      ...data,
    },
  },
});

/** @type {(spot: Record<string, any>) => { name: string, scenes: Record<string, any>[] }} */
let createInput = (spot) => ({
  name: 'Tour',
  scenes: [
    {
      id: 'hall',
      name: 'Hall',
      widget: 'hash',
      spots: [spot],
    },
  ],
});

/**
 * @param {Record<string, any>} spot
 * @param {Partial<WidgetData>} data
 * @param {Record<string, any>} [oldSpot]
 */
let saveSpot = (spot, data, oldSpot) => createStory(createInput(spot), {
  widgets: createWidgets(data),
  oldStory: oldSpot && /** @type {Story} */ (createInput(oldSpot)),
}).scenes[0].spots[0];

const PLACE = {
  x: .1,
  y: .2,
};

describe('stories from agents', () => {
  it('have hotspots in the states of the widget', () => {
    assert.deepEqual(saveSpot({
      label: 'Pump',
      ...PLACE,
    }, {
      imsType: 'spinner',
    }), {
      id: 'pump',
      label: 'Pump',
      positions: {
        0: PLACE,
      },
    });
    assert.deepEqual(saveSpot({
      positions: {
        1.24: PLACE,
      },
      ranges: [[1, 2.51]],
    }, {
      imsType: 'video',
    }), {
      id: 'spot',
      positions: {
        1.2: PLACE,
      },
      ranges: [[1, 2.5]],
    });
    assert.throws(() => saveSpot({
      positions: {
        4: PLACE,
      },
    }, {}), /from 0 to 3/);
  });

  it('do not change what the agent does not know', () => {
    let everywhere = {
      id: 'a',
      positions: {
        0: PLACE,
      },
    };
    assert.deepEqual(saveSpot({
      ...everywhere,
      label: 'New',
    }, {}, everywhere).ranges, undefined);
    assert.deepEqual(saveSpot({
      ...everywhere,
      positions: {
        1: PLACE,
      },
    }, {}, everywhere).ranges, undefined);

    let waiting = saveSpot({
      id: 'a',
    }, {});
    assert.ok(waiting.isUnplaced);
    assert.deepEqual(getSpotInfo(waiting), {
      id: 'a',
    });
    assert.deepEqual(saveSpot(getSpotInfo(waiting), {}, waiting), waiting);
  });

  it('have the hotspots of a YouTube video on its cover', () => {
    let video = {
      imsType: 'video',
      youtubeId: 'video-1',
    };
    assert.deepEqual(saveSpot(PLACE, video), {
      id: 'spot',
      ...PLACE,
    });
    assert.throws(() => saveSpot({
      positions: {
        2: PLACE,
      },
    }, video), /on its cover/);
  });

  it('attach hotspots only to widgets that can do it', () => {
    let pano = {
      imsType: 'pano',
      version: '1.3.9',
    };
    assert.throws(() => saveSpot(PLACE, pano), /1\.4\.0/);
    assert.throws(() => saveSpot({
      anchor: {
        lat: 1,
        lng: 2,
      },
    }, {
      ...pano,
      version: '1.10.0',
    }), /anchor is wrong/);
  });
});
