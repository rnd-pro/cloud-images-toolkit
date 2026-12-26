import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { PROJECT_ROOT, sendCommand, testProject } from './TestProject.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-stories');

const HOTSPOTS = {
  imsType: 'hotspots',
  spots: [],
};

/** @type {(sceneIds: string[]) => Record<string, any>} */
let createFiles = (sceneIds) => ({
  story: {
    name: 'Pump',
    scenes: sceneIds.map((id) => ({
      id,
      name: id,
      widget: 'hash',
    })),
  },
  start: {
    imsType: 'spinner',
  },
  'start-hotspots': HOTSPOTS,
  ...Object.fromEntries(sceneIds.map((id) => [id, HOTSPOTS])),
});

describe('stories', () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testProject(TMP_DIR, 'only the files of the story are written and deleted', async (project) => {
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './ims/',
    }));
    let folder = path.join(project.folder, 'ims/stories/pump');
    await project.withDashboard(async (port) => {
      /** @param {string[]} sceneIds */
      let save = (sceneIds, id = 'pump') => sendCommand(port, 'SAVE_STORY', {
        id,
        files: createFiles(sceneIds),
      });
      let getStories = async () => (await fetch(`http://localhost:${port}/stories/0.json`)).json();

      await save(['pump', 'heat']);
      let { pump } = await getStories();
      assert.deepEqual(pump.files, createFiles(['pump', 'heat']));

      // The widget of the second scene is deleted, so there are no new hotspots for it
      let { heat, ...others } = createFiles(['pump', 'heat']);
      await sendCommand(port, 'SAVE_STORY', {
        id: 'pump',
        files: others,
      });
      assert.deepEqual((await getStories()).pump.files.heat, heat);

      fs.writeFileSync(path.join(folder, 'notes.txt'), 'notes');
      await save(['pump']);
      assert.deepEqual(fs.readdirSync(folder).sort(), ['notes.txt', 'pump.json', 'start-hotspots.json', 'start.json', 'story.json']);

      for (let id of ['..', '.', '../pump', '']) {
        assert.match((await save(['pump'], id)).error, /Invalid IMS descriptor name/);
      }
      assert.match((await save(['../../outside'])).error, /Invalid IMS descriptor name/);
      assert.deepEqual((await getStories()).pump.files, createFiles(['pump']));
      assert.deepEqual(fs.readdirSync(path.join(project.folder, 'ims')), ['stories']);

      await sendCommand(port, 'DELETE_STORY', {
        id: 'pump',
      });
      assert.deepEqual(fs.readdirSync(folder), ['notes.txt']);
      assert.deepEqual(await getStories(), {});
    });
  });

  testProject(TMP_DIR, 'a damaged story does not hide the others and can be deleted', async (project) => {
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './ims/',
    }));
    await project.withDashboard(async (port) => {
      for (let id of ['good', 'bad']) {
        await sendCommand(port, 'SAVE_STORY', {
          id,
          files: createFiles(['pump']),
        });
      }
      fs.writeFileSync(path.join(project.folder, 'ims/stories/bad/story.json'), '{ "name": ');
      let getStories = async () => (await fetch(`http://localhost:${port}/stories/0.json`)).json();
      let { good, bad } = await getStories();
      assert.ok(good.files);
      assert.match(bad.error, /JSON/);
      assert.equal((await sendCommand(port, 'DELETE_STORY', {
        id: 'bad',
      })).error, undefined);
      assert.deepEqual(Object.keys(await getStories()), ['good']);
    });
  });
});
