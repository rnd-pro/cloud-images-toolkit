import { afterEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { customAi } from '../../src/node/connectors/customAi.js';
import { request } from '../../src/node/request.js';

const ACCOUNT = {
  apiUrl: 'https://openrouter.ai/api/v1',
  apiKey: 'key',
  model: 'company/image-model',
  textModel: 'company/text-model',
};
const PICTURE = {
  bytes: Buffer.from('picture'),
  mimeType: 'image/png',
};

/** @param {object} answer */
function mockFetch(answer) {
  /** @type {{ url: string, body: any }[]} */
  let calls = [];
  mock.method(globalThis, 'fetch', async (/** @type {string} */ url, /** @type {RequestInit} */ { body }) => {
    calls.push({
      url,
      body: JSON.parse(String(body)),
    });
    return Response.json(answer);
  });
  return calls;
}

describe('OpenRouter as a custom AI API', () => {
  afterEach(() => mock.restoreAll());

  it('gets the size by its name, and references together with the prompt', async () => {
    let calls = mockFetch({
      data: [
        {
          b64_json: Buffer.from('result').toString('base64'),
        },
      ],
    });
    let bytes = await customAi.createImage({
      prompt: 'A red chair',
      references: [
        PICTURE,
      ],
      size: '2K',
      aspectRatio: '16:9',
    }, ACCOUNT, {
      request,
      signal: new AbortController().signal,
    });
    assert.equal(Buffer.from(bytes).toString(), 'result');
    assert.deepEqual(calls, [
      {
        url: 'https://openrouter.ai/api/v1/images',
        body: {
          model: 'company/image-model',
          prompt: 'A red chair',
          size: '2K',
          aspect_ratio: '16:9',
          input_references: [
            {
              type: 'image_url',
              image_url: {
                url: `data:image/png;base64,${PICTURE.bytes.toString('base64')}`,
              },
            },
          ],
        },
      },
    ]);
  });

  it('chooses only models that can answer with the schema', async () => {
    let calls = mockFetch({
      choices: [
        {
          message: {
            content: '{"description": "A chair", "tags": []}',
          },
        },
      ],
    });
    assert.equal((await customAi.readPicture({
      prompt: 'Describe',
      picture: PICTURE,
      schema: {},
    }, ACCOUNT, {
      request,
    })).description, 'A chair');
    assert.equal(calls[0].url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.deepEqual(calls[0].body.provider, {
      require_parameters: true,
    });
  });
});
