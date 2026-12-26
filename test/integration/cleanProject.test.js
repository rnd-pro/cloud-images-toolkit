import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import { once } from 'events';
import path from 'path';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-clean-project');
const SYNC_DATA_PATH = path.join(TMP_DIR, 'cit-sync-data.json');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** @type {Record<string, number>} */
let uploads = {};

/** Accepts uploads slowly and refuses all other requests */
let cdn = http.createServer(async (req, res) => {
  let body = Buffer.concat(await Array.fromAsync(req)).toString('latin1');
  if (req.method !== 'POST') {
    res.statusCode = 500;
    res.end('CDN is broken');
    return;
  }
  let fileName = body.match(/filename="([^"]+)"/)[1];
  uploads[fileName] = (uploads[fileName] || 0) + 1;
  setTimeout(() => {
    res.end(JSON.stringify({
      result: {
        id: `cdn-${fileName}`,
        uploaded: '2026-01-01',
      },
    }));
  }, 400);
});

/** @returns {Object<string, CloudImageDescriptor>} */
function readSyncData() {
  return JSON.parse(fs.readFileSync(SYNC_DATA_PATH, 'utf8'));
}

/**
 * @param {() => boolean} condition
 */
async function waitUntil(condition) {
  let deadline = Date.now() + 12000;
  while (!condition()) {
    assert.ok(Date.now() < deadline, 'Timeout');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('CIT in a clean project', () => {
  /** @type {import('child_process').ChildProcess} */
  let cit;
  let dashboardUrl = '';

  /**
   * @param {string} [origin]
   * @returns {Promise<WebSocket>}
   */
  function connect(origin) {
    return new Promise((resolve, reject) => {
      let ws = new WebSocket(dashboardUrl.replace('http', 'ws'), origin ? {
        origin,
      } : {});
      ws.on('open', () => resolve(ws));
      ws.on('error', reject);
    });
  }

  /**
   * @param {WsCmdType} cmd
   * @param {any} data
   * @returns {Promise<string>} text of the server reply
   */
  async function send(cmd, data) {
    let ws = await connect();
    let reply = new Promise((resolve, reject) => {
      ws.on('message', (message) => {
        let msg = JSON.parse(message.toString());
        if (msg.cmd === 'TEXT') {
          resolve(msg.data);
        }
      });
      ws.on('close', () => reject(new Error('Server closed the connection')));
    });
    ws.send(JSON.stringify({
      cmd,
      data,
    }));
    try {
      return await reply;
    } finally {
      ws.close();
    }
  }

  before(async () => {
    fs.rmSync(TMP_DIR, {
      recursive: true,
      force: true,
    });
    fs.mkdirSync(TMP_DIR, {
      recursive: true,
    });
    cdn.listen(0, '127.0.0.1');
    await once(cdn, 'listening');
    let cdnUrl = `http://127.0.0.1:${/** @type {import('net').AddressInfo} */ (cdn.address()).port}`;

    // No ports, no image folder: the same as after the first start with the reference config
    fs.writeFileSync(path.join(TMP_DIR, 'cit-config.json'), JSON.stringify({
      syncDataPath: './cit-sync-data.json',
      imsDataFolder: './ims-widgets/',
      imgSrcFolder: './cit-store/',
      apiKeyPath: './API_KEY',
      projectId: 'test',
      imgUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
      uploadUrlTemplate: `${cdnUrl}/upload`,
      fetchUrlTemplate: `${cdnUrl}/{UID}`,
      removeUrlTemplate: `${cdnUrl}/{UID}`,
      variants: ['320'],
      imgTypes: ['png'],
    }));
    fs.writeFileSync(path.join(TMP_DIR, 'API_KEY'), 'key');
    fs.writeFileSync(SYNC_DATA_PATH, JSON.stringify({
      './cit-store/remote.png': {
        cdnId: 'remote',
        alt: '',
      },
    }));

    cit = spawn('node', [path.join(PROJECT_ROOT, 'bin/cit.js')], {
      cwd: TMP_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    dashboardUrl = await new Promise((resolve, reject) => {
      let output = '';
      cit.stdout.on('data', (data) => {
        output += data;
        let url = output.match(/available at (http:\S+)/)?.[1];
        if (url) {
          resolve(url);
        }
      });
      cit.stderr.on('data', (data) => {
        output += data;
      });
      cit.on('exit', () => reject(new Error(`CIT stopped: ${output}`)));
    });
  });

  after(() => {
    cit?.kill('SIGTERM');
    cdn.close();
    cdn.closeAllConnections();
    fs.rmSync(TMP_DIR, {
      recursive: true,
      force: true,
    });
  });

  it('starts and uses one address for the page and the connection', async () => {
    (await connect(dashboardUrl)).close();
    assert.equal((await fetch(dashboardUrl)).status, 200);
  });

  it('refuses connections from other websites', async () => {
    await assert.rejects(connect('https://other.example'), /401/);
  });

  it('refuses requests to a foreign domain with a local address', async () => {
    let status = await new Promise((resolve, reject) => {
      http.get(dashboardUrl, {
        headers: {
          host: `other.example:${new URL(dashboardUrl).port}`,
        },
      }, (res) => {
        res.resume();
        resolve(res.statusCode);
      }).on('error', reject);
    });
    assert.equal(status, 403);
  });

  it('serves only its own static files', async () => {
    assert.equal((await fetch(`${dashboardUrl}/static/logo.svg`)).status, 200);
    let { status } = await fetch(`${dashboardUrl}/static/..%2f..%2f..%2fpackage.txt`);
    assert.equal(status, 404);
    assert.equal((await fetch(`${dashboardUrl}/assets/constructor`)).status, 404);
  });

  it('notifies the other dashboards about a change', async () => {
    let other = await connect();
    let notification = new Promise((resolve) => {
      other.on('message', (message) => resolve(JSON.parse(message.toString()).cmd));
    });
    await send('EDIT', {
      update: {},
    });
    assert.equal(await notification, 'UPDATE');
    other.close();
  });

  it('writes files only to the image folder', async () => {
    let imgData = `data:image/png;base64,${PNG.toString('base64')}`;
    let reply = await send('PUB_DATA_IMG', {
      localPath: './cit-store/../outside.png',
      imgData,
    });
    assert.match(reply, /outside of the image folder/);
    assert.equal(fs.existsSync(path.join(TMP_DIR, 'outside.png')), false);
    await assert.doesNotReject(send('SAVE_IMS', {
      hash: '../outside',
      srcData: {},
    }));
    assert.equal(fs.existsSync(path.join(TMP_DIR, 'outside.json')), false);
  });

  it('stays alive after invalid commands', async () => {
    await send('EDIT', {
      update: {
        './cit-store/unknown.png': {
          alt: 'text',
        },
      },
    });
    assert.match(await send('EDIT', {
      update: {},
      collectionIndex: 7,
    }), /Unknown collection/);
    assert.equal((await fetch(`${dashboardUrl}/sync-data/0.json`)).status, 200);
  });

  it('deletes only the requested IMS descriptor', async () => {
    for (let hash of ['abc', 'abcd']) {
      await send('SAVE_IMS', {
        hash,
        srcData: {
          imsType: 'gallery',
        },
      });
    }
    await send('DELETE_IMS', {
      hash: 'abc',
    });
    await send('DELETE_IMS', {
      hash: '',
    });
    let list = await (await fetch(`${dashboardUrl}/ims-data/0.json`)).json();
    assert.deepEqual(Object.keys(list), ['abcd']);
  });

  it('does not save a failed download and keeps the entry after a failed removal', async () => {
    let selection = ['./cit-store/remote.png'];
    assert.match(await send('FETCH', {
      selection,
    }), /failed: 1/);
    assert.equal(fs.existsSync(path.join(TMP_DIR, 'cit-store/remote.png')), false);
    assert.match(await send('REMOVE', {
      selection,
    }), /failed: 1/);
    assert.ok(readSyncData()['./cit-store/remote.png']);
  });

  it('uploads each image once and keeps edits made during the upload', async () => {
    let storeFolder = path.join(TMP_DIR, 'cit-store');
    let names = ['1.png', '2.png', '3.png', '4.png', '5.png', '6.png'];
    names.slice(0, 5).forEach((name) => {
      fs.writeFileSync(path.join(storeFolder, name), Buffer.concat([PNG, Buffer.from(name)]));
    });
    await waitUntil(() => !!uploads['1.png']);
    fs.writeFileSync(path.join(storeFolder, names[5]), Buffer.concat([PNG, Buffer.from(names[5])]));
    await send('EDIT', {
      update: {
        './cit-store/remote.png': {
          alt: 'edited',
        },
      },
    });
    await waitUntil(() => names.every((name) => !!readSyncData()[`./cit-store/${name}`]));
    // A parallel run would upload the last images again
    await new Promise((resolve) => setTimeout(resolve, 600));
    assert.deepEqual(uploads, Object.fromEntries(names.map((name) => [name, 1])));
    assert.equal(readSyncData()['./cit-store/remote.png'].alt, 'edited');
  });

  it('does not save a config that CIT can not start with', async () => {
    let configPath = path.join(TMP_DIR, 'cit-config.json');
    let content = fs.readFileSync(configPath, 'utf8');
    let { variants, ...config } = JSON.parse(content);
    assert.match(await send('SAVE_CONFIG', {
      config,
    }), /Missing required fields .*variants/);
    assert.match(await send('SAVE_CONFIG', {
      config: {
        ...config,
        variants,
        cdn: 'unknown',
      },
    }), /Unknown CDN connector/);
    assert.equal(fs.readFileSync(configPath, 'utf8'), content);
  });

  it('explains what is wrong with a damaged sync data file', async () => {
    let content = fs.readFileSync(SYNC_DATA_PATH, 'utf8');
    fs.writeFileSync(SYNC_DATA_PATH, content.slice(0, -10));
    let response = await fetch(`${dashboardUrl}/sync-data/0.json`);
    assert.equal(response.status, 500);
    assert.match(await response.text(), /sync data file is damaged/);
    fs.writeFileSync(SYNC_DATA_PATH, content);
    assert.equal((await fetch(`${dashboardUrl}/sync-data/0.json`)).status, 200);
  });
});
