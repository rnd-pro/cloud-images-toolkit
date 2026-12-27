import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { FakeGemini } from './FakeGemini.js';
import { PROJECT_ROOT, sendCommand, testProject, waitUntil } from './TestProject.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-ai-images');
const KEY_FILE = 'CIT_GEMINI_KEY';

/**
 * @param {string} name
 * @param {(tools: { project: import('./TestProject.js').TestProject, gemini: FakeGemini }) => Promise<void>} run
 */
function testAi(name, run) {
  testProject(TMP_DIR, name, async (project) => {
    let gemini = new FakeGemini();
    await gemini.start();
    project.changeConfig((config) => ({
      ...config,
      ai: gemini.config,
    }));
    fs.writeFileSync(path.join(project.folder, KEY_FILE), gemini.key);
    try {
      await run({
        project,
        gemini,
      });
    } finally {
      gemini.release();
      gemini.stop();
    }
  });
}

/** @param {string} port */
let getData = async (port) => /** @type {Promise<AiData>} */ ((await fetch(`http://127.0.0.1:${port}/ai-data/0.json`)).json());

/**
 * @param {string} port
 * @param {string} id
 */
let getPicture = (port, id) => fetch(`http://127.0.0.1:${port}/ai-images/0?path=${encodeURIComponent(id)}`);

/**
 * @param {string} port
 * @param {Partial<AiRequestSettings & { count: number }>} request
 */
let start = (port, request) => sendCommand(port, 'AI_START', {
  collectionIndex: 0,
  request: {
    prompt: 'A red chair',
    references: [],
    size: '1K',
    count: 1,
    ...request,
  },
});

/**
 * @param {string} port
 * @param {WsCmdType} cmd
 * @param {string[]} selection
 */
let change = (port, cmd, selection) => sendCommand(port, cmd, {
  collectionIndex: 0,
  selection,
});

/** @param {string} port */
let waitForAll = (port) => waitUntil(async () => (await getData(port)).requests.every(({ pictures }) => pictures.every(({ state }) => state !== 'running')));

describe('AI images', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testAi('pictures stay in the local folder with their prompt', async ({ project, gemini }) => {
    await project.withDashboard(async (port) => {
      let { data: id } = await start(port, {
        prompt: ' A red chair ',
        aspectRatio: '16:9',
        size: '2K',
        isTransparent: true,
        count: 3,
      });
      await waitForAll(port);
      let { requests: [request], services: [{ error }] } = await getData(port);
      assert.equal(error, '');
      assert.equal(request.id, id);
      assert.equal(request.prompt, 'A red chair');
      assert.deepEqual(request.pictures, [1, 2, 3].map((number) => ({
        number,
        type: 'png',
        width: 1,
        height: 1,
      })));
      let answer = await getPicture(port, `ai:${id}/2`);
      assert.equal(answer.headers.get('content-type'), 'image/png');
      assert.deepEqual(Buffer.from(await answer.arrayBuffer()), gemini.picture);
    });
    assert.equal(gemini.prompts.length, 3);
    assert.equal(gemini.prompts[0].store, false);
    assert.deepEqual(gemini.prompts[0].response_format, {
      type: 'image',
      image_size: '2K',
      aspect_ratio: '16:9',
      background: 'transparent',
      mime_type: 'image/png',
    });
    assert.equal(project.uploadsCount, 0);
  });

  testAi('images of the collection and made pictures are references', async ({ project, gemini }) => {
    project.writeImage('a.png', 'chair');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 1);
      let { data: id } = await start(port, {});
      await waitForAll(port);
      await start(port, {
        references: ['./store/a.png', `ai:${id}/1`],
      });
      await waitForAll(port);
      let [, ...files] = gemini.prompts[1].input;
      assert.deepEqual(files.map(({ mime_type, data }) => [mime_type, data]), [
        ['image/png', [...project.stored.values()][0].toString('base64')],
        ['image/png', gemini.picture.toString('base64')],
      ]);
      await start(port, {
        references: ['../secret.png'],
      });
      await waitForAll(port);
      assert.match((await getData(port)).requests.find(({ references }) => references.includes('../secret.png')).pictures[0].error, /not there any more/);
      assert.equal(gemini.prompts.length, 2);
    });
  });

  testAi('suggested texts use the tags of the collection and are not saved', async ({ project, gemini }) => {
    project.changeConfig((config) => ({
      ...config,
      ai: {
        ...gemini.config,
        language: 'German',
      },
    }));
    ['a', 'b'].forEach((name) => project.writeImage(`${name}.png`, name));
    gemini.description = {
      description: ' Ein roter\n Stuhl ',
      tags: ['MÖBEL', 'rot, alt', 'Stuhl', 'rot'],
    };
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 2);
      await sendCommand(port, 'EDIT', {
        collectionIndex: 0,
        update: {
          './store/a.png': {
            tags: ['Stuhl'],
          },
          './store/b.png': {
            tags: ['Möbel'],
          },
        },
      });
      let saved = project.readSyncData();
      let describeImage = (/** @type {string} */ imgPath) => sendCommand(port, 'AI_DESCRIBE', {
        collectionIndex: 0,
        imgPath,
      });
      assert.deepEqual((await describeImage('./store/a.png')).data, {
        alt: 'Ein roter Stuhl',
        tags: ['Möbel', 'rot', 'alt'],
      });
      assert.match((await describeImage('../secret.png')).data.error, /not in the collection/);
      gemini.description = null;
      assert.match((await describeImage('./store/a.png')).data.error, /gave no description/);
      assert.deepEqual(project.readSyncData(), saved);
    });
    let [{ model, input, response_format: format, store }] = gemini.prompts;
    assert.equal(model, 'gemini-3.1-flash-lite');
    assert.equal(format.mime_type, 'application/json');
    assert.equal(store, false);
    assert.match(input[0].text, /in German/);
    assert.match(input[0].text, /"Möbel"/);
    assert.equal(input[1].type, 'image');
  });

  testAi('a picture can be a new version of an image', async ({ project, gemini }) => {
    project.writeImage('a.png', 'chair');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 1);
      let { cdnId, alt } = project.readSyncData()['./store/a.png'];
      let save = (/** @type {string} */ params) => fetch(`http://127.0.0.1:${port}/local-images/0?path=./store/a.png&new-version=1${params}`, {
        method: 'PUT',
        body: new Uint8Array(gemini.picture),
      });
      assert.deepEqual(await (await save('')).json(), {
        hasLocalChanges: false,
      });
      let image = project.readSyncData()['./store/a.png'];
      assert.notEqual(image.cdnId, cdnId);
      assert.equal(image.alt, alt);
      assert.equal(image.edits, undefined);
      assert.deepEqual(image.oldVersions.map((version) => version.cdnId), [cdnId]);
      assert.deepEqual(fs.readFileSync(path.join(project.folder, 'store/a.png')), gemini.picture);
      assert.equal((await fetch(`http://127.0.0.1:${port}/local-images/0?path=./store/b.png&new-version=1`, {
        method: 'PUT',
        body: new Uint8Array(gemini.picture),
      })).status, 400);
    });
  });

  testAi('the reason of a failure is in the history', async ({ project }) => {
    await project.withDashboard(async (port) => {
      await start(port, {
        prompt: 'something refused',
      });
      await waitForAll(port);
      assert.match((await getData(port)).requests[0].pictures[0].error, /made no picture. This is against the rules/);
      fs.writeFileSync(path.join(project.folder, KEY_FILE), 'wrong');
      let { data: id } = await start(port, {});
      await waitForAll(port);
      let { pictures } = (await getData(port)).requests.find((request) => request.id === id);
      assert.match(pictures[0].error, /does not take this API key/);
      fs.rmSync(path.join(project.folder, KEY_FILE));
      assert.match((await getData(port)).services[0].error, /Save the API key of Google Gemini as \.\/CIT_GEMINI_KEY/);
      assert.match((await start(port, {})).error, /Save the API key/);
    });
  });

  testAi('stopped and deleted pictures do not come back', async ({ project, gemini }) => {
    await project.withDashboard(async (port) => {
      let { data: id } = await start(port, {
        prompt: 'slow',
        count: 4,
      });
      await waitUntil(() => gemini.prompts.length === 2);
      assert.match((await sendCommand(port, 'SAVE_CONFIG', {
        profiles: {},
      })).error, /still making pictures/);
      await change(port, 'AI_STOP', [`ai:${id}/1`, `ai:${id}/3`]);
      await change(port, 'AI_DELETE', [`ai:${id}/2`]);
      gemini.release();
      await waitForAll(port);
      let { pictures } = (await getData(port)).requests[0];
      assert.deepEqual(pictures.map(({ number, state, error }) => [number, state, error]), [
        [1, 'failed', 'Stopped'],
        [3, 'failed', 'Stopped'],
        [4, undefined, undefined],
      ]);
      assert.equal(gemini.prompts.length, 3);
      await change(port, 'AI_DELETE', [`ai:${id}/1`, `ai:${id}/3`, `ai:${id}/4`]);
      assert.deepEqual(fs.readdirSync(path.join(project.folder, 'cit-ai')), []);
    });
  });

  testAi('a restart does not leave pictures that are never ready', async ({ project, gemini }) => {
    await project.withDashboard(async (port) => {
      await start(port, {
        prompt: 'slow',
      });
      await waitUntil(() => gemini.prompts.length === 1);
    });
    await project.withDashboard(async (port) => {
      let [{ state, error }] = (await getData(port)).requests[0].pictures;
      assert.equal(state, 'failed');
      assert.match(error, /CIT was stopped/);
    });
  });

  testAi('the browser gets no key and no other files', async ({ project, gemini }) => {
    fs.writeFileSync(path.join(project.folder, '1.png'), 'secret');
    await project.withDashboard(async (port) => {
      let { data: id } = await start(port, {});
      await waitForAll(port);
      for (let address of ['CFG.js', 'ai-data/0.json']) {
        let text = await (await fetch(`http://127.0.0.1:${port}/${address}`)).text();
        assert.ok(!text.includes(gemini.key), address);
      }
      for (let wrongId of ['ai:../1', `ai:${id}/../../1`, `ai:${id}/request`, './1.png', `ai:${id}/2`]) {
        assert.equal((await getPicture(port, wrongId)).status, 404, wrongId);
      }
      await change(port, 'AI_DELETE', ['ai:../1', './1.png']);
      assert.ok(fs.existsSync(path.join(project.folder, '1.png')));
    });
  });

  testAi('results can not be in a folder that is uploaded', async ({ project, gemini }) => {
    project.changeConfig((config) => ({
      ...config,
      ai: {
        ...gemini.config,
        folder: './store/ai/',
      },
    }));
    let { code, output } = await project.runCit();
    assert.equal(code, 1);
    assert.match(output, /CIT would upload all of them/);
  });
});
