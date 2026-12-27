import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import { once } from 'events';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../');
const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-serve');
const HTTP_PORT = 19181;

describe('serve', () => {
  /** @type {import('child_process').ChildProcess} */
  let serverProcess;

  before(() => {
    if (fs.existsSync(TMP_DIR)) {
      fs.rmSync(TMP_DIR, { recursive: true });
    }
    fs.mkdirSync(path.join(TMP_DIR, 'store'), { recursive: true });

    let config = {
      syncDataPath: path.join(TMP_DIR, 'sync-data.json'),
      imsDataFolder: path.join(TMP_DIR, 'ims-widgets'),
      imgSrcFolder: path.join(TMP_DIR, 'store/'),
      apiKeyPath: path.join(TMP_DIR, 'API_KEY'),
      projectId: 'test-project',
      imgUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
      previewUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
      uploadUrlTemplate: 'https://api.example.com/{PROJECT}/upload',
      fetchUrlTemplate: 'https://api.example.com/{PROJECT}/{UID}/blob',
      removeUrlTemplate: 'https://api.example.com/{PROJECT}/{UID}',
      variants: ['320', '640', 'max'],
      imgTypes: ['png', 'jpg'],
      httpPort: HTTP_PORT,
    };
    fs.writeFileSync(path.join(TMP_DIR, 'cit-config.json'), JSON.stringify(config));
    fs.writeFileSync(path.join(TMP_DIR, 'API_KEY'), 'test-api-key');

    return new Promise((resolve, reject) => {
      serverProcess = spawn('node', [path.join(PROJECT_ROOT, 'src/node/serve.js')], {
        cwd: TMP_DIR,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let startTimeout = setTimeout(() => {
        reject(new Error('Server start timeout'));
      }, 15000);
      serverProcess.stdout.on('data', (data) => {
        if (data.toString().includes('dashboard is available')) {
          clearTimeout(startTimeout);
          resolve(undefined);
        }
      });
      serverProcess.stderr.on('data', (data) => {
        let msg = data.toString();
        if (!msg.includes('ExperimentalWarning')) {
          clearTimeout(startTimeout);
          reject(new Error(`Server error: ${msg}`));
        }
      });
    });
  });

  after(async () => {
    if (serverProcess?.exitCode === null) {
      serverProcess.kill('SIGTERM');
      await once(serverProcess, 'close');
    }
    if (fs.existsSync(TMP_DIR)) {
      fs.rmSync(TMP_DIR, { recursive: true });
    }
  });

  it('GET / returns HTML with the application script', async () => {
    let res = await fetch(`http://localhost:${HTTP_PORT}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'text/html');
    let body = await res.text();
    assert.ok(body.includes('<!DOCTYPE html>'));
    assert.ok(body.includes('<cit-ui>'));
    let script = await fetch(`http://localhost:${HTTP_PORT}${body.match(/<script src="([^"]+)"/)[1]}`);
    assert.equal(script.status, 200);
    assert.equal(script.headers.get('content-type'), 'text/javascript');
  });

  it('GET /CFG.js returns JS module', async () => {
    let res = await fetch(`http://localhost:${HTTP_PORT}/CFG.js`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'text/javascript');
    let body = await res.text();
    assert.ok(body.includes('export const CFG'));
  });

  it('GET /CFG.js does NOT contain apiKey', async () => {
    let res = await fetch(`http://localhost:${HTTP_PORT}/CFG.js`);
    let body = await res.text();
    assert.ok(!body.includes('test-api-key'), 'API key must not be exposed to browser');
  });

  it('only the addresses of collections return data', async () => {
    let res = await fetch(`http://localhost:${HTTP_PORT}/sync-data/0.json`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/json');
    assert.deepEqual(await res.json(), {});
    for (let address of ['data.json', 'sync-data.json', 'ims-data.json', 'sync-data/7.json']) {
      assert.equal((await fetch(`http://localhost:${HTTP_PORT}/${address}`)).status, 404, address);
    }
  });

  it('GET /ims-files/*.json tells which widget files are damaged', async () => {
    let folder = path.join(TMP_DIR, 'ims-widgets');
    fs.writeFileSync(path.join(folder, 'good.json'), '{"imsType": "gallery"}');
    fs.writeFileSync(path.join(folder, 'cut.json'), '{"imsType": ');
    fs.writeFileSync(path.join(folder, 'empty.json'), 'null');
    let files = await (await fetch(`http://localhost:${HTTP_PORT}/ims-files/0.json`)).json();
    assert.deepEqual(files.good.data, {
      imsType: 'gallery',
    });
    assert.ok(!Number.isNaN(Date.parse(files.good.date)));
    assert.ok(files.cut.error);
    assert.ok(files.empty.error);
    let data = await (await fetch(`http://localhost:${HTTP_PORT}/ims-data/0.json`)).json();
    assert.deepEqual(Object.keys(data), [
      'good',
    ]);
  });

  it('unknown route returns error', async () => {
    let res = await fetch(`http://localhost:${HTTP_PORT}/unknown`);
    let body = await res.text();
    assert.equal(res.status, 404);
    assert.ok(body.includes('ERROR'));
  });

  it('WebSocket connection works and handles messages', async () => {
    let { default: WebSocket } = await import('ws');
    let ws = new WebSocket(`ws://localhost:${HTTP_PORT}`);

    await new Promise((resolve, reject) => {
      ws.on('open', resolve);
      ws.on('error', reject);
      setTimeout(() => reject(new Error('WS connect timeout')), 3000);
    });

    ws.send(JSON.stringify({
      cmd: 'EDIT',
      data: {},
    }));

    let response = await new Promise((resolve, reject) => {
      ws.on('message', (data) => {
        resolve(JSON.parse(data.toString()));
      });
      setTimeout(() => reject(new Error('WS response timeout')), 3000);
    });

    assert.equal(response.cmd, 'TEXT');
    assert.ok(response.data.includes('updated'));
    ws.close();
  });
});
