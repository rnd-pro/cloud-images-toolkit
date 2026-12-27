import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { FakeGemini } from './FakeGemini.js';
import { PROJECT_ROOT, sendCommand, testProject, waitUntil } from './TestProject.js';
import { withAgent } from './withAgent.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-mcp-ai');

/**
 * @param {string} name
 * @param {Partial<AiConfig>} settings
 * @param {(tools: { project: import('./TestProject.js').TestProject, gemini: FakeGemini }) => Promise<void>} run
 */
function testAgentAi(name, settings, run) {
  testProject(TMP_DIR, name, async (project) => {
    let gemini = new FakeGemini();
    await gemini.start();
    project.changeConfig((config) => ({
      ...config,
      ai: {
        ...gemini.config,
        ...settings,
      },
    }));
    fs.writeFileSync(path.join(project.folder, 'CIT_GEMINI_KEY'), gemini.key);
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

describe('AI images for agents', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testAgentAi('an agent gets the tools only from the user', {}, async ({ project, gemini }) => {
    await withAgent(project, async (call, client) => {
      let { tools } = await client.listTools();
      assert.ok(!tools.some(({ name }) => /_ai_|make_images/.test(name)));
      assert.equal((await call('cit_collections')).data.collections[0].canMakeImages, false);
    });
    await project.withDashboard(async (port) => {
      for (let [cmd, data] of /** @type {[WsCmdType, object][]} */ ([
        ['AI_START', {
          isAgent: true,
          request: {
            prompt: 'A red chair',
            references: [],
            size: '1K',
            count: 1,
          },
        }],
        ['AI_SAVE', {
          id: 'ai:20260101-000000-aaaaaa/1',
          name: 'chair',
        }],
      ])) {
        assert.match((await sendCommand(port, cmd, {
          collectionIndex: 0,
          ...data,
        })).error, /Only the user can turn it on/);
      }
    });
    assert.equal(gemini.prompts.length, 0);
  });

  testAgentAi('an agent makes a picture and saves it as a new image', {
    allowAgents: true,
  }, async ({ project, gemini }) => {
    project.writeImage('a.png', 'chair');
    await withAgent(project, async (call) => {
      await call('cit_sync');
      let { content, data } = await call('cit_make_images', {
        prompt: 'The chair is blue now',
        references: ['./store/a.png'],
      });
      assert.ok(!JSON.stringify(content).includes(gemini.key), 'the answer contains the API key');
      assert.equal(gemini.prompts[0].input.length, 2);
      assert.equal(data.madeBy, 'agent');
      assert.equal(data.imagesLeftToday, 19);
      let [{ picture, state }] = data.pictures;
      assert.equal(state, 'ready');
      assert.equal(content[2].data, gemini.picture.toString('base64'));
      let { file } = JSON.parse(content[1].text);
      assert.deepEqual(fs.readFileSync(path.join(project.folder, file)), gemini.picture);
      assert.equal(project.uploadsCount, 1);

      let save = (/** @type {string} */ name) => call('cit_save_ai_image', {
        picture,
        path: name,
      });
      for (let [name, reason] of /** @type {[string, RegExp][]} */ ([
        ['a', /already in the collection/],
        ['a.jpg', /without the extension/],
        ['../a', /outside of the image folder/],
        ['chairs/', /no file name/],
      ])) {
        assert.match((await save(name)).data.error, reason, name);
      }
      assert.equal((await save('chairs/blue')).data.path, './store/chairs/blue.png');
      assert.equal((await save('./store/chairs/blue.png')).data.path, './store/chairs/blue.png');
      assert.equal(project.uploadsCount, 2);
      let { data: list } = await call('cit_ai_images');
      assert.equal(list.requests[0].pictures[0].savedAs, './store/chairs/blue.png');
      assert.equal((await call('cit_find_images', {
        query: 'blue',
      })).data.total, 1);
    });
  });

  testAgentAi('pictures that are not ready can be read later', {
    allowAgents: true,
  }, async ({ project, gemini }) => {
    await withAgent(project, async (call) => {
      let making = call('cit_make_images', {
        prompt: 'A slow chair',
      });
      await waitUntil(() => gemini.prompts.length === 1);
      let { data: { requests: [{ request, pictures }] } } = await call('cit_ai_images');
      assert.equal(pictures[0].state, 'running');
      assert.match((await call('cit_save_ai_image', {
        picture: pictures[0].picture,
        path: 'chair',
      })).data.error, /no ready picture/);
      let reading = call('cit_ai_images', {
        request,
      });
      gemini.release();
      for (let { data } of await Promise.all([
        making,
        reading,
      ])) {
        assert.equal(data.request, request);
        assert.equal(data.pictures[0].state, 'ready');
      }
      assert.equal(gemini.prompts.length, 1);
    });
  });

  testAgentAi('the limit per day stays after a deletion, and the user can go on', {
    allowAgents: true,
    agentImagesPerDay: 3,
  }, async ({ project, gemini }) => {
    await project.withDashboard(async (port) => {
      await withAgent(project, async (call) => {
        let { data } = await call('cit_make_images', {
          prompt: 'A red chair',
          count: 2,
        });
        assert.equal(data.imagesLeftToday, 1);
        await sendCommand(port, 'AI_DELETE', {
          collectionIndex: 0,
          selection: data.pictures.map((/** @type {{ picture: string }} */ { picture }) => picture),
        });
        assert.match((await call('cit_make_images', {
          prompt: 'A red chair',
          count: 2,
        })).data.error, /3 images per day, only 1 left/);
        await sendCommand(port, 'AI_START', {
          collectionIndex: 0,
          request: {
            prompt: 'A green chair',
            references: [],
            size: '1K',
            count: 4,
          },
        });
        await waitUntil(() => gemini.prompts.length === 6);
        let { data: { imagesLeftToday, requests } } = await call('cit_ai_images');
        assert.equal(imagesLeftToday, 1);
        assert.deepEqual(requests.map((/** @type {{ madeBy: string }} */ { madeBy }) => madeBy), ['user']);
      });
    });
  });
});
