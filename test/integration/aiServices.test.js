import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { AI_SERVICES } from '../../src/iso/aiServices.js';
import { getPixelSize } from '../../src/node/connectors/openai.js';
import { FakeGemini } from './FakeGemini.js';
import { FakeOpenAi } from './FakeOpenAi.js';
import { PROJECT_ROOT, sendCommand, testProject, waitUntil } from './TestProject.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-ai-services');

/**
 * @param {string} name
 * @param {AiServiceType} service - the main one
 * @param {(tools: { project: import('./TestProject.js').TestProject, gemini: FakeGemini, openai: FakeOpenAi }) => Promise<void>} run
 */
function testServices(name, service, run) {
  testProject(TMP_DIR, name, async (project) => {
    let gemini = new FakeGemini();
    let openai = new FakeOpenAi();
    await Promise.all([
      gemini.start(),
      openai.start(),
    ]);
    project.changeConfig((config) => ({
      ...config,
      ai: {
        ...gemini.config,
        service,
        openai: {
          apiUrl: openai.url,
        },
      },
    }));
    fs.writeFileSync(path.join(project.folder, 'CIT_GEMINI_KEY'), gemini.key);
    fs.writeFileSync(path.join(project.folder, 'CIT_OPENAI_KEY'), openai.key);
    try {
      await run({
        project,
        gemini,
        openai,
      });
    } finally {
      gemini.stop();
      openai.stop();
    }
  });
}

/** @param {string} port */
let getData = async (port) => /** @type {Promise<AiData>} */ ((await fetch(`http://127.0.0.1:${port}/ai-data/0.json`)).json());

/**
 * @param {string} port
 * @param {object} request
 * @returns {Promise<AiRequest>} when its pictures are ready
 */
async function make(port, request) {
  let { data: id, error } = await sendCommand(port, 'AI_START', {
    collectionIndex: 0,
    request: {
      prompt: 'A red chair',
      references: [],
      size: '1K',
      count: 1,
      ...request,
    },
  });
  assert.equal(error, undefined);
  let find = async () => (await getData(port)).requests.find((item) => item.id === id);
  await waitUntil(async () => (await find()).pictures.every(({ state }) => state !== 'running'));
  return find();
}

describe('AI services', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  test('OpenAI takes all sizes that can be chosen', () => {
    let { sizes, aspectRatios } = AI_SERVICES.openai;
    for (let size of sizes) {
      for (let ratio of aspectRatios) {
        let [width, height] = getPixelSize(size, ratio, []).split('x').map(Number);
        let [x, y] = ratio.split(':').map(Number);
        let info = `${size} ${ratio}: ${width}x${height}`;
        assert.ok(width % 16 === 0 && height % 16 === 0 && Math.max(width, height) <= 3840, info);
        assert.ok(width * height >= 655360 && width * height <= 8294400, info);
        assert.ok(Math.abs(width / height / (x / y) - 1) < .03, info);
      }
    }
    assert.equal(getPixelSize('1K', '1:1', []), '1024x1024');
    assert.equal(getPixelSize('4K', '16:9', []), '3840x2160');
  });

  testServices('each request can use another service', 'gemini', async ({ project, gemini, openai }) => {
    project.writeImage('a.png', 'chair');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 1);
      assert.deepEqual((await getData(port)).services.map(({ service, error }) => [service, Boolean(error)]), [
        ['gemini', false],
        ['openai', false],
        ['custom', true],
      ]);
      assert.equal((await make(port, {})).service, 'gemini');
      assert.equal(gemini.prompts.length, 1);
      let request = await make(port, {
        service: 'openai',
        aspectRatio: '16:9',
        size: '4K',
        quality: 'low',
        isTransparent: true,
      });
      assert.equal(request.model, 'gpt-image-2.6-sunburst');
      assert.equal(request.pictures[0].state, undefined);
      assert.deepEqual(fs.readFileSync(path.join(project.folder, 'cit-ai', request.id, '1.png')), openai.picture);
      let changed = await make(port, {
        service: 'openai',
        references: ['./store/a.png'],
      });
      assert.equal(changed.quality, 'medium');
      let [first, second] = openai.prompts;
      assert.deepEqual(first, {
        path: '/v1/images/generations',
        body: {
          model: 'gpt-image-2.6-sunburst',
          prompt: 'A red chair',
          size: '3840x2160',
          quality: 'low',
          background: 'transparent',
          output_format: 'png',
        },
      });
      assert.equal(second.path, '/v1/images/edits');
      assert.equal(second.body.store, false);
      assert.equal(second.body.images[0].image_url, `data:image/png;base64,${[...project.stored.values()][0].toString('base64')}`);
      let { error } = await sendCommand(port, 'AI_START', {
        collectionIndex: 0,
        request: {
          prompt: 'A red chair',
          references: [],
          size: '1K',
          quality: 'low',
          count: 1,
        },
      });
      assert.match(error, /wrong value/);
      assert.equal(gemini.prompts.length, 1);
    });
  });

  testServices('OpenAI explains why there is no picture', 'openai', async ({ project }) => {
    await project.withDashboard(async (port) => {
      assert.match((await make(port, {
        prompt: 'something refused',
      })).pictures[0].error, /^OpenAI made no picture\. Your request was rejected/);
      fs.writeFileSync(path.join(project.folder, 'CIT_OPENAI_KEY'), 'wrong');
      assert.match((await make(port, {})).pictures[0].error, /^OpenAI does not take this API key/);
      fs.rmSync(path.join(project.folder, 'CIT_OPENAI_KEY'));
      assert.deepEqual((await getData(port)).services.map(({ service, error }) => [service, Boolean(error)]), [
        ['openai', true],
        ['gemini', false],
        ['custom', true],
      ]);
    });
  });

  testServices('the main service suggests descriptions', 'openai', async ({ project, gemini, openai }) => {
    project.writeImage('a.png', 'chair');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 1);
      let describeImage = async () => (await sendCommand(port, 'AI_DESCRIBE', {
        collectionIndex: 0,
        imgPath: './store/a.png',
      })).data;
      assert.deepEqual(await describeImage(), {
        alt: 'A red chair',
        tags: ['chair'],
      });
      openai.description = null;
      assert.match((await describeImage()).error, /I can not describe it/);
      let text = await (await fetch(`http://127.0.0.1:${port}/CFG.js`)).text();
      assert.ok(!text.includes(openai.key) && !text.includes('CIT_OPENAI_KEY'));
    });
    let [{ path: address, body }] = openai.prompts;
    assert.equal(address, '/v1/responses');
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    assert.equal(body.text.format.schema.additionalProperties, false);
    assert.equal(gemini.prompts.length, 0);
  });
});
