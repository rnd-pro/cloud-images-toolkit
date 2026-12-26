import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { bunny } from '../../src/node/connectors/bunny.js';
import { cloudflare } from '../../src/node/connectors/cloudflare.js';
import { cloudinary } from '../../src/node/connectors/cloudinary.js';
import { imagekit } from '../../src/node/connectors/imagekit.js';

const API_KEYS = {
  bunny: 'pass:my-zone:https://my-zone.b-cdn.net',
  cloudflare: 'token',
  cloudinary: 'cloud:key:secret',
  imagekit: 'private:https://ik.imagekit.io/my-id',
};

let connectors = {
  bunny,
  cloudflare,
  cloudinary,
  imagekit,
};

/**
 * @param {string} name
 * @returns {CITConfig}
 */
function createConfig(name) {
  let cfg = /** @type {CITConfig} */ ({
    apiKey: API_KEYS[name],
    // ImageKit takes its URL from the key
    projectId: name === 'imagekit' ? '' : 'project',
    imgSrcFolder: './store/',
  });
  connectors[name].applyDefaults(cfg);
  return cfg;
}

describe('connector requests', () => {
  let originalFetch = globalThis.fetch;
  /** @type {{ url: string, method: string }[]} */
  let calls;
  /** @type {() => Response} */
  let respond;

  beforeEach(() => {
    calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push({
        url: String(url),
        method: init.method,
      });
      return respond();
    };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  Object.keys(connectors).forEach((name) => {
    it(`${name}: HTTP errors are not taken for success`, async () => {
      respond = () => new Response('{"message":"denied"}', {
        status: 403,
      });
      let connector = connectors[name];
      let cfg = createConfig(name);
      await assert.rejects(connector.upload(new Uint8Array(1), 'a.png', cfg, './store/a.png', () => false), /HTTP 403/);
      await assert.rejects(connector.fetchBlob('id', cfg), /HTTP 403/);
      await assert.rejects(connector.remove('id', cfg), /HTTP 403/);
    });

    it(`${name}: an image that is already gone counts as removed`, async () => {
      respond = () => new Response('', {
        status: 404,
      });
      await connectors[name].remove('id', createConfig(name));
    });
  });

  it('bunny: images with the same name in different folders have different IDs', async () => {
    respond = () => new Response('', {
      status: 201,
    });
    let cfg = createConfig('bunny');
    let first = await bunny.upload(new Uint8Array(1), '1.png', cfg, './store/shoe/1.png', () => false);
    let second = await bunny.upload(new Uint8Array(1), '1.png', cfg, './store/my chair/1.png', () => false);
    assert.equal(first.cdnId, 'shoe/1.png');
    assert.equal(second.cdnId, 'my%20chair/1.png');
    assert.equal(calls[1].url, 'https://storage.bunnycdn.com/project/my%20chair/1.png');
  });

  it('bunny: a changed image does not replace the old one', async () => {
    respond = () => new Response('', {
      status: 201,
    });
    let isIdUsed = (id) => id === 'shoe/1.png';
    let { cdnId } = await bunny.upload(new Uint8Array(1), '1.png', createConfig('bunny'), './store/shoe/1.png', isIdUsed);
    assert.match(cdnId, /^shoe\/1-[0-9a-f]{8}\.png$/);
  });

  it('imagekit: uses the file path for URLs and the file ID for the API', async () => {
    respond = () => Response.json({
      fileId: 'file-id',
      filePath: '/a_1b2c.png',
      createdAt: '2026-01-01',
    });
    let result = await imagekit.upload(new Uint8Array(1), 'a.png', createConfig('imagekit'), './store/a.png', () => false);
    assert.equal(result.cdnId, 'a_1b2c.png');
    assert.equal(result.remoteId, 'file-id');
  });
});
