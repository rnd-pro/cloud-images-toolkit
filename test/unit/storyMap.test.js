import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createImsSpots } from '../../src/iso/spotTimeline.js';
import { createWaitingPlace, fitSpots } from '../../src/iso/spotPlace.js';
import { getSceneColumns, getStoryProblems } from '../../src/iso/storyProblems.js';

/** @type {(imsType: string, count?: number) => WidgetData} */
let createWidget = (imsType, count = 4) => ({
  imsType,
  cdnIdList: Array(count).fill('image'),
});

/**
 * @param {Record<string, string[]>} links - scenes and the ones that they open
 * @returns {Story}
 */
let createStory = (links) => ({
  name: 'Pump',
  scenes: Object.entries(links).map(([id, targets]) => ({
    id,
    name: id,
    widget: `hash-${id}`,
    spots: targets.map((scene, index) => ({
      id: `spot-${index}`,
      label: scene,
      scene,
      x: .5,
      y: .5,
    })),
  })),
});

/** @type {(scenes: StoryScene[]) => string[]} */
let getIds = (scenes) => scenes.map(({ id }) => id);

const STORY = createStory({
  map: ['hall'],
  hall: ['pump', 'sound', 'map'],
  sound: ['heat'],
  pump: ['heat', 'hall'],
  heat: [],
  lost: ['pump', 'island'],
  island: ['lost'],
});

describe('map of a story', () => {
  it('has the scenes in columns by the number of steps, in the order of the links', () => {
    let { columns, lost } = getSceneColumns(STORY);
    assert.deepEqual(columns.map(getIds), [['map'], ['hall'], ['pump', 'sound'], ['heat']]);
    assert.deepEqual(getIds(lost), ['lost', 'island']);
  });

  it('can be empty', () => {
    assert.deepEqual(getSceneColumns(createStory({})), {
      columns: [],
      lost: [],
    });
  });
});

describe('problems of a story', () => {
  let widgets = Object.fromEntries(STORY.scenes.map(({ widget }) => [widget, {
    date: '',
    data: createWidget('spinner'),
  }]));

  it('are scenes without a way, deleted widgets and hotspots without a place', () => {
    let { 'hash-heat': heat, ...others } = widgets;
    let story = structuredClone(STORY);
    story.scenes[1].spots[0].isUnplaced = true;
    assert.deepEqual(getStoryProblems(story, others).map(({ sceneId, spotId, type }) => [sceneId, spotId, type]), [
      ['hall', 'spot-0', 'place'],
      ['heat', undefined, 'widget'],
      ['lost', undefined, 'way'],
      ['island', undefined, 'way'],
    ]);
  });

  it('are not found in a complete story', () => {
    let story = createStory({
      map: ['hall'],
      hall: ['map'],
    });
    assert.deepEqual(getStoryProblems(story, widgets), []);
  });
});

describe('a hotspot without a place', () => {
  it('does not cover the others and is a usual one for IMS', () => {
    let widget = createWidget('spinner');
    /** @type {StorySpot[]} */
    let spots = [];
    ['a', 'b', 'c'].forEach((id) => spots.push({
      id,
      ...createWaitingPlace(spots, widget),
    }));
    assert.equal(new Set(spots.map(({ positions }) => positions[0].y)).size, 3);
    assert.deepEqual(createImsSpots(spots[0], null), [
      {
        id: 'a',
      },
    ]);
  });

  it('belongs to the first image of a gallery', () => {
    assert.deepEqual(createWaitingPlace([], createWidget('gallery')).ranges, [[0, 0]]);
  });
});

describe('another widget of a scene', () => {
  let anchored = {
    id: 'a',
    label: 'Hall',
    scene: 'hall',
    anchor: {
      yaw: 10,
      pitch: 5,
    },
  };

  it('keeps the places that it can have', () => {
    let turning = {
      id: 'b',
      positions: {
        0: {
          x: .1,
          y: .2,
        },
      },
    };
    assert.deepEqual(fitSpots([anchored], createWidget('pano', 1)), [anchored]);
    assert.deepEqual(fitSpots([turning], createWidget('diff', 2)), [turning]);
  });

  it('makes new places instead of the wrong ones, the links stay', () => {
    let [spot] = fitSpots([anchored], createWidget('spinner'));
    assert.deepEqual(spot, {
      id: 'a',
      label: 'Hall',
      scene: 'hall',
      positions: {
        0: {
          x: .5,
          y: .5,
        },
      },
      isUnplaced: true,
    });
    assert.deepEqual(fitSpots([spot], createWidget('map')), [
      {
        id: 'a',
        label: 'Hall',
        scene: 'hall',
        x: .5,
        y: .5,
        isUnplaced: true,
      },
    ]);
  });
});
