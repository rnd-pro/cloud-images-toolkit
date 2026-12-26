import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { bunny } from '../../src/node/connectors/bunny.js';
import { cloudflare } from '../../src/node/connectors/cloudflare.js';
import { cloudinary } from '../../src/node/connectors/cloudinary.js';
import { custom } from '../../src/node/connectors/custom.js';
import { imagekit } from '../../src/node/connectors/imagekit.js';
import { request } from '../../src/node/request.js';

const API_KEYS = {
  bunny: 'pass:my-zone:https://my-zone.b-cdn.net',
  cloudflare: 'token',
  cloudinary: 'cloud:key:secret',
  custom: 'token',
  imagekit: 'private:https://ik.imagekit.io/my-id',
};

let connectors = {
  bunny,
  cloudflare,
  cloudinary,
  custom,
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
    ...(name === 'custom' && {
      imgUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
      uploadUrlTemplate: 'https://api.example.com/{PROJECT}',
      fetchUrlTemplate: 'https://api.example.com/{PROJECT}/{UID}/blob',
      removeUrlTemplate: 'https://api.example.com/{PROJECT}/{UID}',
    }),
  });
  connectors[name].applyDefaults(cfg);
  return cfg;
}

/**
 * @param {string} imgPath
 * @param {string[]} [usedIds]
 * @returns {CdnUploadSource}
 */
function createImage(imgPath, usedIds = []) {
  return {
    bytes: new Uint8Array(1),
    fileName: imgPath.split('/').pop(),
    imgPath,
    sha256: '0123456789abcdef',
    isIdUsed: (cdnId) => usedIds.includes(cdnId),
  };
}

const UPLOADED_IMAGE = {
  cdnId: 'id',
  uploadDate: '2026-01-01',
};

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
      await assert.rejects(connector.upload(createImage('./store/a.png'), cfg, request), /HTTP 403/);
      await assert.rejects(connector.fetchBlob(UPLOADED_IMAGE, cfg, request), /HTTP 403/);
      await assert.rejects(connector.remove(UPLOADED_IMAGE, cfg, request), /HTTP 403/);
    });

    it(`${name}: an image that is already gone counts as removed`, async () => {
      respond = () => new Response('', {
        status: 404,
      });
      await connectors[name].remove(UPLOADED_IMAGE, createConfig(name), request);
    });
  });

  it('bunny: images with the same name in different folders have different IDs', async () => {
    respond = () => new Response('', {
      status: 201,
    });
    let cfg = createConfig('bunny');
    let first = await bunny.upload(createImage('./store/shoe/1.png'), cfg, request);
    let second = await bunny.upload(createImage('./store/my chair/1.png'), cfg, request);
    assert.equal(first.cdnId, 'shoe/1.png');
    assert.equal(second.cdnId, 'my%20chair/1.png');
    assert.equal(calls[1].url, 'https://storage.bunnycdn.com/project/my%20chair/1.png');
  });

  it('bunny: a changed image does not replace the old one', async () => {
    respond = () => new Response('', {
      status: 201,
    });
    let image = createImage('./store/shoe/1.png', ['shoe/1.png']);
    let { cdnId } = await bunny.upload(image, createConfig('bunny'), request);
    assert.equal(cdnId, 'shoe/1-01234567.png');
  });

  it('imagekit: uses the file path for URLs and the file ID for the API', async () => {
    respond = () => Response.json({
      fileId: 'file-id',
      filePath: '/a_1b2c.png',
      createdAt: '2026-01-01',
    });
    let result = await imagekit.upload(createImage('./store/a.png'), createConfig('imagekit'), request);
    assert.equal(result.cdnId, 'a_1b2c.png');
    assert.equal(result.remoteId, 'file-id');

    await imagekit.remove({
      ...UPLOADED_IMAGE,
      ...result,
    }, createConfig('imagekit'), request);
    assert.equal(calls[1].url, 'https://api.imagekit.io/v1/files/file-id');
  });
});
