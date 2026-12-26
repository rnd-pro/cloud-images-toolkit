import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import WebSocket from 'ws';
import { PROJECT_ROOT, testProject } from './TestProject.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-settings');

/**
 * @param {string} port
 * @param {Record<string, any>} profiles - changed settings by the indexes of the collections
 * @returns {Promise<{ data?: ProfileError[], error?: string }>}
 */
function save(port, profiles) {
  return new Promise((resolve, reject) => {
    let ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.on('open', () => ws.send(JSON.stringify({
      cmd: 'SAVE_CONFIG',
      id: 1,
      data: {
        profiles,
      },
    })));
    ws.on('message', (message) => {
      let { cmd, data } = JSON.parse(message.toString());
      if (cmd === 'RESULT') {
        resolve(data);
        ws.close();
      }
    });
    ws.on('error', reject);
  });
}

/**
 * Two collections, the second one has a key in the config
 * @param {import('./TestProject.js').TestProject} project
 */
function addCollection(project) {
  project.changeConfig((config) => [
    config,
    {
      ...config,
      name: 'second',
      apiKey: 'own key',
      syncDataPath: './second.json',
      imgSrcFolder: './second/',
    },
  ]);
  return JSON.parse(readConfig(project));
}

/** @param {import('./TestProject.js').TestProject} project */
let readConfig = (project) => fs.readFileSync(path.join(project.folder, 'cit-config.json'), 'utf8');

describe('settings', () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testProject(TMP_DIR, 'wrong values are explained by field and nothing is saved', async (project) => {
    let [first, second] = addCollection(project);
    let content = readConfig(project);
    await project.withDashboard(async (port) => {
      let { variants, ...withoutVariants } = second;
      /** @type {[any, string][]} */
      let wrongProfiles = [
        [withoutVariants, 'variants'],
        [{ ...second, imgTypes: [] }, 'imgTypes'],
        [{ ...second, cdn: 'unknown' }, 'cdn'],
        [{ ...second, cdn: 'cloudinary' }, 'apiKeyPath'],
        [{ ...second, apiKeyPath: './no-file' }, 'apiKeyPath'],
        [{ ...second, imgUrlTemplate: 'https://example.com/' }, 'imgUrlTemplate'],
        [{ ...second, httpPort: 70000 }, 'httpPort'],
      ];
      for (let [profile, field] of wrongProfiles) {
        let { data } = await save(port, {
          0: {
            ...first,
            name: 'changed',
          },
          1: profile,
        });
        assert.deepEqual(data.map(({ collectionIndex, fields }) => [collectionIndex, Object.keys(fields)]), [[1, [field]]]);
      }
      assert.equal(readConfig(project), content);
    });
  });

  testProject(TMP_DIR, 'all changed collections are saved and used after a restart', async (project) => {
    let [first, { apiKey, ...second }] = addCollection(project);
    await project.withDashboard(async (port) => {
      let { data } = await save(port, {
        0: {
          ...first,
          name: 'renamed',
        },
        1: {
          ...second,
          variants: ['640'],
        },
      });
      assert.deepEqual(data, []);
      let getCode = () => fetch(`http://127.0.0.1:${port}/CFG.js`).then((response) => response.text(), () => '');
      let code = '';
      let deadline = Date.now() + 8000;
      while (!code.includes('renamed') && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        code = await getCode();
      }
      assert.match(code, /renamed/);
      assert.match(code, /640/);
      assert.doesNotMatch(code, /own key/);
      assert.deepEqual(JSON.parse(readConfig(project)), [
        {
          ...first,
          name: 'renamed',
        },
        {
          ...second,
          variants: ['640'],
          apiKey,
        },
      ]);
    });
  });

  testProject(TMP_DIR, 'a config that was changed in another program is not overwritten', async (project) => {
    let [first] = addCollection(project);
    await project.withDashboard(async (port) => {
      project.changeConfig(([, second]) => [first, {
        ...second,
        name: 'changed outside',
      }]);
      let { error } = await save(port, {
        0: {
          ...first,
          name: 'renamed',
        },
      });
      assert.match(error, /changed outside of the dashboard/);
      assert.match(readConfig(project), /changed outside/);
    });
  });
});
