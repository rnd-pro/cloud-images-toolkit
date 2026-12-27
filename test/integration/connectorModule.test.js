import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import { once } from 'events';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-connector-module');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** A folder is used as the CDN */
const CONNECTOR = `
import fs from 'fs';

export default {
  name: 'Folder',
  applyDefaults(cfg) {
    cfg.secret = 'secret-' + cfg.apiKey;
    cfg.imgUrlTemplate = 'https://img.example.com/{UID}?w={VARIANT}';
    cfg.originalUrlTemplate = 'https://img.example.com/{UID}';
  },
  async upload({ bytes, sha256 }) {
    fs.writeFileSync('cdn/' + sha256, bytes);
    return {
      cdnId: sha256,
    };
  },
  async fetchBlob({ cdnId }) {
    return fs.readFileSync('cdn/' + cdnId);
  },
  async remove({ cdnId }) {
    fs.rmSync('cdn/' + cdnId);
  },
};
`;

const PROFILE = {
  name: 'test',
  cdn: './my-cdn.js',
  syncDataPath: './data.json',
  imgSrcFolder: './store/',
  apiKeyEnv: 'TEST_CDN_KEY',
  variants: ['320', 'max'],
  imgTypes: ['png'],
};

/** @param {string} filePath */
function getPath(filePath) {
  return path.join(TMP_DIR, filePath);
}

/** @param {() => boolean} condition */
async function waitUntil(condition) {
  let deadline = Date.now() + 8000;
  while (!condition()) {
    assert.ok(Date.now() < deadline, 'Timeout');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('connector module of the user', () => {
  /** @type {import('child_process').ChildProcess} */
  let cit;
  let output = '';
  let dashboardUrl = '';

  /** @param {WsMsg} message */
  async function send(message) {
    let ws = new WebSocket(dashboardUrl.replace('http', 'ws'));
    await new Promise((resolve) => ws.on('open', resolve));
    ws.send(JSON.stringify(message));
    return ws;
  }

  before(async () => {
    fs.rmSync(TMP_DIR, {
      recursive: true,
      force: true,
    });
    ['store', 'cdn'].forEach((folder) => fs.mkdirSync(getPath(folder), {
      recursive: true,
    }));
    fs.writeFileSync(getPath('my-cdn.js'), CONNECTOR);
    fs.writeFileSync(getPath('package.json'), '{"type":"module"}');
    fs.writeFileSync(getPath('cit-config.json'), JSON.stringify(PROFILE));
    fs.writeFileSync(getPath('store/a.png'), PNG);

    cit = spawn('node', [path.join(PROJECT_ROOT, 'src/node/serve.js')], {
      cwd: TMP_DIR,
      env: {
        ...process.env,
        TEST_CDN_KEY: 'test-api-key',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    [cit.stdout, cit.stderr].forEach((stream) => stream.on('data', (data) => {
      output += data;
    }));
    await waitUntil(() => /available at (http:\S+)/.test(output));
    [, dashboardUrl] = output.match(/available at (http:\S+)/);
  });

  after(async () => {
    if (cit?.exitCode === null) {
      cit.kill();
      await once(cit, 'close');
    }
    fs.rmSync(TMP_DIR, {
      recursive: true,
      force: true,
    });
  });

  it('uploads, downloads and deletes images', async () => {
    await waitUntil(() => fs.readFileSync(getPath('data.json'), 'utf8').includes('cdnId'));
    let selection = ['./store/a.png'];
    fs.rmSync(getPath('store/a.png'));
    let ws = await send({
      cmd: 'FETCH',
      data: {
        selection,
      },
    });
    await waitUntil(() => fs.existsSync(getPath('store/a.png')));
    assert.deepEqual(fs.readFileSync(getPath('store/a.png')), PNG);

    ws.send(JSON.stringify({
      cmd: 'REMOVE',
      data: {
        selection,
      },
    }));
    await waitUntil(() => fs.readFileSync(getPath('data.json'), 'utf8') === '{}');
    assert.deepEqual(fs.readdirSync(getPath('cdn')), []);
    ws.close();
  });

  it('gives the browser no secrets, and only the values of the user for editing', async () => {
    let code = await (await fetch(`${dashboardUrl}/CFG.js`)).text();
    assert.doesNotMatch(code, /test-api-key/);
    let { configs, profiles } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
    assert.equal(configs[0].originalUrlTemplate, 'https://img.example.com/{UID}');
    assert.deepEqual(profiles, [PROFILE]);
  });

  it('writes only the values of the user to the config', async () => {
    let profile = {
      ...PROFILE,
      variants: ['640'],
    };
    let ws = await send({
      cmd: 'SAVE_CONFIG',
      data: {
        profiles: {
          0: profile,
        },
      },
    });
    await waitUntil(() => fs.readFileSync(getPath('cit-config.json'), 'utf8').includes('640'));
    assert.deepEqual(JSON.parse(fs.readFileSync(getPath('cit-config.json'), 'utf8')), profile);
    ws.close();
  });
});
