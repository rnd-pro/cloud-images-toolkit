import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createCollection } from '../../src/node/createCollection.js';
import { getImgUrl } from '../../src/iso/getImgUrl.js';

const TMP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../TMP/test-create-collection');
const KEY_VARIABLE = 'CIT_TEST_API_KEY';

/**
 * @param {string} apiKey
 * @param {Partial<CITConfig>} [options]
 * @returns {CITConfig}
 */
function createProfile(apiKey, options) {
  let apiKeyPath = path.join(TMP_DIR, 'API_KEY');
  fs.writeFileSync(apiKeyPath, apiKey);
  return /** @type {CITConfig} */ ({
    syncDataPath: './data.json',
    imgSrcFolder: './store/',
    variants: ['320', 'max'],
    imgTypes: ['png'],
    apiKeyPath,
    ...options,
  });
}

describe('createCollection', () => {
  before(() => fs.mkdirSync(TMP_DIR, {
    recursive: true,
  }));

  after(() => {
    delete process.env[KEY_VARIABLE];
    fs.rmSync(TMP_DIR, {
      recursive: true,
      force: true,
    });
  });

  let defaultUrls = {
    cloudinary: {
      apiKey: 'cloud:key:secret',
      size: 'https://res.cloudinary.com/cloud/image/upload/w_320,c_fit,f_auto,q_auto/id',
      original: 'https://res.cloudinary.com/cloud/image/upload/f_auto,q_auto/id',
    },
    imagekit: {
      apiKey: 'private:https://ik.imagekit.io/my-id/',
      size: 'https://ik.imagekit.io/my-id/tr:w-320/id',
      original: 'https://ik.imagekit.io/my-id/id',
    },
    bunny: {
      apiKey: 'pass:zone:https://zone.b-cdn.net',
      size: 'https://zone.b-cdn.net/id?width=320',
      original: 'https://zone.b-cdn.net/id',
    },
  };

  Object.entries(defaultUrls).forEach(([cdn, { apiKey, size, original }]) => {
    it(`${cdn}: default image URLs are complete, also for names of variants`, async () => {
      let { cfg } = await createCollection(createProfile(apiKey, {
        cdn,
      }));
      assert.equal(getImgUrl(cfg, 'id', '320'), size);
      assert.equal(getImgUrl(cfg, 'id', 'max'), original);
      assert.equal(cfg.previewUrlTemplate, cfg.imgUrlTemplate);
    });
  });

  it('keeps names of variants in own URL templates', async () => {
    let { cfg } = await createCollection(createProfile('cloud:key:secret', {
      cdn: 'cloudinary',
      imgUrlTemplate: 'https://res.cloudinary.com/{PROJECT}/image/upload/t_{VARIANT}/{UID}',
    }));
    assert.equal(getImgUrl(cfg, 'id', 'max'), 'https://res.cloudinary.com/cloud/image/upload/t_max/id');
  });

  it('does not change the values of the user', async () => {
    let profile = createProfile('cloud:key:secret', {
      cdn: 'cloudinary',
    });
    let copy = structuredClone(profile);
    await createCollection(profile);
    assert.deepEqual(profile, copy);
  });

  it('takes the API key from the environment first, then from the file', async () => {
    let profile = createProfile('from-file', {
      cdn: 'cloudflare',
      projectId: 'id',
      imgUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
      apiKeyEnv: KEY_VARIABLE,
    });
    assert.equal((await createCollection(profile)).cfg.apiKey, 'from-file');
    process.env[KEY_VARIABLE] = 'from-env';
    assert.equal((await createCollection(profile)).cfg.apiKey, 'from-env');

    let { apiKeyPath, ...withoutFile } = profile;
    assert.equal((await createCollection(withoutFile)).cfg.apiKey, 'from-env');
    delete process.env[KEY_VARIABLE];
    await assert.rejects(createCollection(withoutFile), new RegExp(KEY_VARIABLE));
  });

  it('explains which values are missing', async () => {
    await assert.rejects(createCollection(createProfile('key')), /Missing required fields .*projectId, imgUrlTemplate/);
    await assert.rejects(createCollection(createProfile('key', {
      cdn: 'cloudflare',
    })), /projectId/);
    let { apiKeyPath, ...withoutKey } = createProfile('key');
    await assert.rejects(createCollection(withoutKey), /apiKeyPath or apiKeyEnv/);
  });
});
