import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { FakeAiApi } from './FakeAiApi.js';
import { createImage, PROJECT_ROOT, sendCommand, testProject, waitUntil } from './TestProject.js';
import { withAgent } from './withAgent.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-custom-ai');

/** The picture tells what the module has got */
const MODULE = `
export default {
  name: 'My AI',
  sizes: ['small', 'large'],
  aspectRatios: ['1:1'],
  maxReferences: 1,
  async createImage({ prompt, size, references }, { model, apiKey }, { request, signal }) {
    let picture = Buffer.from('${createImage('').toString('base64')}', 'base64');
    let text = JSON.stringify([prompt, size, references.length, model, apiKey, typeof request, signal.aborted]);
    return Buffer.concat([picture, Buffer.from(text)]);
  },
};
`;

/**
 * @param {string} port
 * @param {object} [request]
 * @returns {Promise<AiRequest>} when its picture is ready
 */
async function make(port, request) {
  let { data: id, error } = await sendCommand(port, 'AI_START', {
    collectionIndex: 0,
    request: {
      prompt: 'A red chair',
      references: [],
      size: 'Auto',
      count: 1,
      ...request,
    },
  });
  assert.equal(error, undefined);
  let find = async () => (await getData(port)).requests.find((item) => item.id === id);
  await waitUntil(async () => (await find()).pictures[0].state !== 'running');
  return find();
}

/** @param {string} port */
let getData = async (port) => /** @type {Promise<AiData>} */ ((await fetch(`http://127.0.0.1:${port}/ai-data/0.json`)).json());

/**
 * @param {string} name
 * @param {(tools: { project: import('./TestProject.js').TestProject, api: FakeAiApi, setCustomApi: (custom: AiServiceConfig) => void }) => Promise<void>} run
 */
function testCustomApi(name, run) {
  testProject(TMP_DIR, name, async (project) => {
    let api = new FakeAiApi();
    await api.start();
    let setCustomApi = (/** @type {AiServiceConfig} */ custom) => project.changeConfig((config) => ({
      ...config,
      ai: {
        service: 'custom',
        allowAgents: true,
        custom,
      },
    }));
    setCustomApi({
      apiUrl: `${api.url}/v1/`,
      model: 'image-model',
      textModel: 'text-model',
    });
    try {
      await run({
        project,
        api,
        setCustomApi,
      });
    } finally {
      api.stop();
    }
  });
}

describe('Custom AI API', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testCustomApi('it makes pictures with the API of OpenAI', async ({ project, api }) => {
    project.writeImage('a.png', 'chair');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 1);
      let [{ service, name, error }] = (await getData(port)).services;
      assert.deepEqual([service, name, error], ['custom', '127.0.0.1', '']);

      let request = await make(port);
      assert.deepEqual(fs.readFileSync(path.join(project.folder, 'cit-ai', request.id, '1.png')), api.picture);
      assert.deepEqual(JSON.parse(api.received[0].body), {
        model: 'image-model',
        prompt: 'A red chair',
      });
      assert.equal(api.received[0].authorization, undefined);

      fs.writeFileSync(path.join(project.folder, 'CIT_AI_KEY'), 'ai key');
      api.received = [];
      await make(port, {
        size: '2K',
        aspectRatio: '1:1',
        quality: 'high',
      });
      let [creation, download] = api.received;
      assert.equal(creation.authorization, 'Bearer ai key');
      let { size, quality } = JSON.parse(creation.body);
      assert.deepEqual([size, quality], ['2048x2048', 'high']);
      assert.deepEqual([download.path, download.authorization], ['/picture', undefined]);

      api.received = [];
      assert.equal((await make(port, {
        references: ['./store/a.png'],
      })).pictures[0].state, undefined);
      let [{ path: address, body }] = api.received;
      assert.equal(address, '/v1/images/edits');
      assert.match(body, /name="image"; filename="1\.png"\r\nContent-Type: image\/png/);
      assert.ok(body.includes('chair'));

      assert.match((await make(port, {
        prompt: 'no credits',
      })).pictures[0].error, /^Insufficient credits/);
      let text = await (await fetch(`http://127.0.0.1:${port}/ai-data/0.json`)).text();
      assert.ok(!text.includes('ai key') && !text.includes('CIT_AI_KEY'));
    });
  });

  testCustomApi('it suggests descriptions, and tells what is missing', async ({ project, api, setCustomApi }) => {
    project.writeImage('a.png', 'chair');
    let describeImage = async (/** @type {string} */ port) => (await sendCommand(port, 'AI_DESCRIBE', {
      collectionIndex: 0,
      imgPath: './store/a.png',
    })).data;
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 1);
      assert.deepEqual(await describeImage(port), {
        alt: 'A red chair',
        tags: ['chair'],
      });
      api.description = 'It is a chair.';
      assert.match((await describeImage(port)).error, /gave no description\. It is a chair/);
      let { model, response_format: format } = JSON.parse(api.received[0].body);
      assert.deepEqual([model, format.json_schema.strict], ['text-model', true]);
    });

    setCustomApi({
      apiUrl: 'https://ai.example.com/v1',
      model: 'image-model',
    });
    await project.withDashboard(async (port) => {
      assert.match((await describeImage(port)).error, /Write the model for descriptions/);
      assert.match((await getData(port)).services[0].error, /Save the API key of ai\.example\.com as \.\/CIT_AI_KEY/);
    });
    for (let [custom, reason] of /** @type {[AiServiceConfig, RegExp][]} */ ([
      [{}, /needs "apiUrl" or "module"/],
      [{
        apiUrl: 'openrouter.ai/api/v1',
      }, /Wrong address/],
      [{
        module: './nothing.js',
      }, /AI module file not found/],
    ])) {
      setCustomApi(custom);
      assert.match((await project.runCit('check', '--offline')).output, reason);
    }
  });

  testCustomApi('a module of the user works with any other API', async ({ project, api, setCustomApi }) => {
    fs.writeFileSync(path.join(project.folder, 'my-ai.js'), MODULE);
    setCustomApi({
      module: './my-ai.js',
      model: 'my-model',
    });
    project.writeImage('a.png', 'chair');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Object.keys(project.readSyncData()).length === 1);
      let [{ name, sizes, defaultSize, error }] = (await getData(port)).services;
      assert.deepEqual([name, sizes, defaultSize, error], ['My AI', ['small', 'large'], 'small', '']);
      let { id } = await make(port, {
        size: 'large',
        references: ['./store/a.png'],
      });
      assert.ok(fs.readFileSync(path.join(project.folder, 'cit-ai', id, '1.png')).includes('["A red chair","large",1,"my-model","","function",false]'));
      assert.match((await sendCommand(port, 'AI_DESCRIBE', {
        collectionIndex: 0,
        imgPath: './store/a.png',
      })).data.error, /My AI makes only images/);
    });
    await withAgent(project, async (call, client) => {
      let { tools } = await client.listTools();
      let { size } = /** @type {any} */ (tools.find(({ name }) => name === 'cit_make_images')).inputSchema.properties;
      assert.deepEqual(size.enum, ['small', 'large']);
      assert.equal((await call('cit_make_images', {
        prompt: 'A red chair',
      })).data.pictures[0].state, 'ready');
    });
    assert.equal(api.received.length, 0);
  });
});
