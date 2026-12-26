import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addScenes, addSpot, moveScene, removeScene } from '../../src/iso/editStory.js';
import { areFilesSaved, createId, createStoryFiles, getStoryCode, readStory } from '../../src/iso/storyFiles.js';

const OPTIONS = {
  imsUrlTemplate: 'https://example.com/ims/{HASH}.json',
  startWidget: {
    imsType: 'spinner',
  },
};

/** Two scenes that open each other */
function createStory() {
  let story = addScenes({
    name: 'Pump',
    scenes: [],
  }, [
    {
      name: 'Pump',
      widget: 'hash-pump',
    },
    {
      name: 'Heat',
      widget: 'hash-heat',
    },
  ]);
  [['pump', 'heat'], ['heat', 'pump']].forEach(([from, to]) => {
    ({ story } = addSpot(story, from, {
      label: to,
      x: .5,
      y: .5,
      scene: to,
    }));
  });
  return story;
}

/** @type {(data: any) => any} */
let getSaved = (data) => JSON.parse(JSON.stringify(data));

describe('names of the story files', () => {
  it('are safe and unique', () => {
    assert.equal(createId('../Crème brûlée & Co.', [], 'story'), 'creme-brulee-co');
    assert.equal(createId('Насос', [], 'story'), 'story');
    assert.equal(createId('Насос', ['story', 'story-2'], 'story'), 'story-3');
  });

  it('of the scenes are not the common ones', () => {
    let { scenes } = addScenes({
      name: '',
      scenes: [],
    }, ['Start', 'Story', 'Start hotspots', 'Start'].map((name) => ({
      name,
      widget: 'hash',
    })));
    assert.deepEqual(scenes.map(({ id }) => id), ['start-2', 'story-2', 'start-hotspots-2', 'start-3']);
  });
});

describe('files of a story', () => {
  it('have the addresses of the next scenes', () => {
    let files = createStoryFiles(createStory(), 'pump', OPTIONS);
    assert.deepEqual(Object.keys(files).sort(), ['heat', 'pump', 'start', 'start-hotspots', 'story']);
    assert.equal(files.pump.spots[0].targetSrcData, 'https://example.com/ims/hash-heat.json');
    assert.equal(files.pump.spots[0].targetHotspotsData, 'https://example.com/ims/stories/pump/heat.json');
    assert.deepEqual(files['start-hotspots'], files.pump);
    // Otherwise the navigation graph of the viewer has the first scene twice
    assert.equal(files.heat.spots[0].targetSrcData, 'https://example.com/ims/stories/pump/start.json');
    assert.equal(files.heat.spots[0].targetHotspotsData, 'https://example.com/ims/stories/pump/start-hotspots.json');
  });

  it('give the same story when they are read again', () => {
    let story = createStory();
    let files = getSaved(createStoryFiles(story, 'pump', OPTIONS));
    assert.deepEqual(readStory(files), story);
    assert.equal(areFilesSaved(createStoryFiles(readStory(files), 'pump', OPTIONS), files), true);
    assert.equal(areFilesSaved(createStoryFiles(story, 'pump', {
      ...OPTIONS,
      imsUrlTemplate: 'https://other.example.com/{HASH}.json',
    }), files), false);
  });

  it('change, but the embed code does not', () => {
    let story = moveScene(createStory(), 'heat', 0);
    let files = createStoryFiles(story, 'pump', OPTIONS);
    assert.deepEqual(files['start-hotspots'], files.heat);
    assert.equal(getStoryCode('pump', OPTIONS.imsUrlTemplate), '<ims-viewer src-data="https://example.com/ims/stories/pump/start.json" hotspots="https://example.com/ims/stories/pump/start-hotspots.json"></ims-viewer>');
  });
});

describe('scenes', () => {
  it('are removed together with the hotspots that open them', () => {
    let { scenes } = removeScene(createStory(), 'heat');
    assert.deepEqual(scenes.map(({ id, spots }) => [id, spots.length]), [['pump', 0]]);
  });

  it('are moved before the scene of the given position', () => {
    let story = addScenes(createStory(), [
      {
        name: 'Hall',
        widget: 'hash-hall',
      },
    ]);
    /** @type {(id: string, position: number) => string[]} */
    let move = (id, position) => moveScene(story, id, position).scenes.map((scene) => scene.id);
    assert.deepEqual(move('hall', 0), ['hall', 'pump', 'heat']);
    assert.deepEqual(move('pump', 2), ['heat', 'pump', 'hall']);
    assert.deepEqual(move('pump', 3), ['heat', 'hall', 'pump']);
    assert.deepEqual(move('heat', 1), ['pump', 'heat', 'hall']);
  });
});
