import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import { once } from 'events';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-sync-engine');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Runs in a separate process: commands come as code, because the config is read from the working folder */
const HOST_SCRIPT = `
import { FolderSync } from '${path.join(PROJECT_ROOT, 'src/node/FolderSync.js')}';
process.on('message', async ({ method, args }) => {
  try {
    process.send({ result: await FolderSync[method](...args) ?? null });
  } catch (error) {
    process.send({ error: error.message });
  }
});
FolderSync.startAll();
process.send({ result: 'ready' });
`;

/**
 * @param {string} text
 * @returns {Buffer} an image of the same size with other content
 */
function createImage(text) {
  return Buffer.concat([PNG, Buffer.from(text)]);
}

/** A temporary project with its own simulated CDN, so tests can run at the same time */
class TestProject {

  /** Images stored by the CDN: content by ID
   * @type {Map<string, Buffer>} */
  stored = new Map();
  uploadsCount = 0;
  maxActiveRequests = 0;
  /** Pauses in seconds, one for each refused request
   * @type {number[]} */
  busyResponses = [];
  output = '';
  #activeRequests = 0;
  /** @type {import('child_process').ChildProcess | null} */
  #cit = null;
  #cdn = http.createServer((req, res) => this.#respond(req, res));

  /** @param {string} name */
  constructor(name) {
    this.folder = path.join(TMP_DIR, name);
    this.syncDataPath = path.join(this.folder, 'sync-data.json');
  }

  async create() {
    fs.mkdirSync(path.join(this.folder, 'store'), {
      recursive: true,
    });
    this.#cdn.listen(0, '127.0.0.1');
    await once(this.#cdn, 'listening');
    let cdnUrl = `http://127.0.0.1:${/** @type {import('net').AddressInfo} */ (this.#cdn.address()).port}`;
    fs.writeFileSync(path.join(this.folder, 'cit-config.json'), JSON.stringify({
      name: 'test',
      syncDataPath: './sync-data.json',
      imgSrcFolder: './store/',
      apiKeyPath: './API_KEY',
      projectId: 'test',
      imgUrlTemplate: 'https://example.com/{UID}/{VARIANT}',
      uploadUrlTemplate: `${cdnUrl}/upload`,
      fetchUrlTemplate: `${cdnUrl}/{UID}`,
      removeUrlTemplate: `${cdnUrl}/{UID}`,
      variants: ['320'],
      imgTypes: ['png'],
    }));
    fs.writeFileSync(path.join(this.folder, 'API_KEY'), 'key');
  }

  async destroy() {
    await this.stop();
    this.#cdn.close();
    this.#cdn.closeAllConnections();
  }

  /**
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   */
  async #respond(req, res) {
    let body = Buffer.concat(await Array.fromAsync(req));
    if (this.busyResponses.length) {
      res.writeHead(429, {
        'Retry-After': String(this.busyResponses.shift()),
      });
      res.end();
      return;
    }
    this.maxActiveRequests = Math.max(this.maxActiveRequests, ++this.#activeRequests);
    await new Promise((resolve) => setTimeout(resolve, 30));
    this.#activeRequests--;

    let id = req.url.slice(1);
    if (req.method === 'POST') {
      id = `id-${++this.uploadsCount}`;
      let start = body.indexOf(PNG);
      this.stored.set(id, body.subarray(start, body.indexOf('\r\n--', start + PNG.length)));
      res.end(JSON.stringify({
        result: {
          id,
          uploaded: '2026-01-01',
        },
      }));
    } else if (!this.stored.has(id)) {
      res.writeHead(404);
      res.end();
    } else if (req.method === 'DELETE') {
      this.stored.delete(id);
      res.end();
    } else {
      res.end(this.stored.get(id));
    }
  }

  async start() {
    this.output = '';
    this.#cit = spawn('node', ['--input-type=module', '-e', HOST_SCRIPT], {
      cwd: this.folder,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
    [this.#cit.stdout, this.#cit.stderr].forEach((stream) => stream.on('data', (data) => {
      this.output += data;
    }));
    await once(this.#cit, 'message');
  }

  async stop() {
    if (this.#cit?.exitCode === null && !this.#cit.signalCode) {
      this.#cit.kill();
      await once(this.#cit, 'exit');
    }
    this.#cit = null;
  }

  /**
   * Calls a method of FolderSync
   * @param {string} method
   * @param {...any} args
   */
  async call(method, ...args) {
    let reply = once(this.#cit, 'message');
    this.#cit.send({
      method,
      args,
    });
    let [{ result, error }] = await reply;
    if (error) {
      throw new Error(error);
    }
    return result;
  }

  /** @param {string} name */
  getImagePath(name) {
    return path.join(this.folder, 'store', name);
  }

  /**
   * @param {string} name
   * @param {string} text
   */
  writeImage(name, text) {
    fs.writeFileSync(this.getImagePath(name), createImage(text));
  }

  /** @returns {Object<string, CloudImageDescriptor>} */
  readSyncData() {
    return fs.existsSync(this.syncDataPath) ? JSON.parse(fs.readFileSync(this.syncDataPath, 'utf8')) : {};
  }

  /** @param {Object<string, any>} images */
  writeSyncData(images) {
    fs.writeFileSync(this.syncDataPath, JSON.stringify(Object.fromEntries(Object.entries(images).map(([name, image]) => [
      `./store/${name}`,
      {
        alt: '',
        width: '1',
        height: '1',
        ...image,
      },
    ]))));
  }

}

/**
 * @param {string} name
 * @param {(project: TestProject) => Promise<void>} run
 */
function testProject(name, run) {
  it(name, async () => {
    let project = new TestProject(name.replaceAll(' ', '-'));
    try {
      await project.create();
      await run(project);
    } finally {
      await project.destroy();
    }
  });
}

/** @param {() => boolean} condition */
async function waitUntil(condition) {
  let deadline = Date.now() + 10000;
  while (!condition()) {
    assert.ok(Date.now() < deadline, 'Timeout');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe('sync engine', {
  concurrency: 4,
}, () => {
  let removeFolder = () => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  });
  before(removeFolder);
  after(removeFolder);

  testProject('converts sync data of CIT 1.x without uploads and keeps a backup', async (project) => {
    let backupPath = `${project.syncDataPath}.v1-backup`;
    project.writeImage('b.png', 'b');
    project.writeSyncData({
      'b.png': {
        cdnId: 'old-b',
        alt: 'text',
        custom: 'field',
      },
      'a.png': {
        cdnId: 'old-a',
      },
    });
    let original = fs.readFileSync(project.syncDataPath, 'utf8');
    await project.start();
    await waitUntil(() => fs.existsSync(backupPath));
    await waitUntil(() => !!project.readSyncData()['./store/b.png'].sha256);
    assert.equal(fs.readFileSync(backupPath, 'utf8'), original);

    let data = project.readSyncData();
    assert.deepEqual(Object.keys(data), ['./store/a.png', './store/b.png']);
    let { sha256, ...image } = data['./store/b.png'];
    assert.deepEqual(image, JSON.parse(original)['./store/b.png']);
    assert.deepEqual(data['./store/a.png'], JSON.parse(original)['./store/a.png']);
    assert.equal(project.uploadsCount, 0);
  });

  testProject('uploads a changed image, keeps the old CDN copy and deletes both with the image', async (project) => {
    project.writeImage('a.png', 'first');
    await project.start();
    await waitUntil(() => fs.existsSync(project.syncDataPath));
    await project.call('edit', {
      './store/a.png': {
        alt: 'text',
      },
    });

    project.writeImage('a.png', 'second');
    await waitUntil(() => project.readSyncData()['./store/a.png'].cdnId === 'id-2');
    let image = project.readSyncData()['./store/a.png'];
    assert.equal(image.alt, 'text');
    assert.deepEqual(image.oldVersions.map(({ cdnId }) => cdnId), ['id-1']);
    assert.deepEqual([...project.stored.keys()], ['id-1', 'id-2']);

    // Undo while CIT is running
    project.writeImage('a.png', 'first');
    await waitUntil(() => project.readSyncData()['./store/a.png'].cdnId === 'id-1');
    assert.deepEqual(project.readSyncData()['./store/a.png'].oldVersions.map(({ cdnId }) => cdnId), ['id-2']);
    assert.equal(project.uploadsCount, 2);

    assert.deepEqual(await project.call('remove', ['./store/a.png']), {
      done: 1,
      failed: 0,
    });
    assert.deepEqual(project.readSyncData(), {});
    assert.equal(project.stored.size, 0);
  });

  testProject('does not replace a new version from another computer with an old local file', async (project) => {
    project.writeImage('a.png', 'first');
    await project.start();
    await waitUntil(() => fs.existsSync(project.syncDataPath));
    project.writeImage('a.png', 'second');
    await waitUntil(() => project.readSyncData()['./store/a.png'].cdnId === 'id-2');
    await project.stop();

    project.writeImage('a.png', 'first');
    await project.start();
    await waitUntil(() => project.output.includes('Local files with an old version of the image: 1'));
    assert.equal(project.readSyncData()['./store/a.png'].cdnId, 'id-2');

    await project.call('fetch', ['./store/a.png']);
    assert.deepEqual(fs.readFileSync(project.getImagePath('a.png')), createImage('second'));
    assert.equal(project.uploadsCount, 2);
  });

  testProject('keeps the CDN image, description and tags of a moved file', async (project) => {
    project.writeImage('a.png', 'a');
    project.writeImage('b.png', 'b');
    await project.start();
    await waitUntil(() => Object.keys(project.readSyncData()).length === 2);
    await project.call('edit', {
      './store/a.png': {
        alt: 'text',
        tags: ['tag'],
      },
    });
    let { cdnId } = project.readSyncData()['./store/a.png'];

    fs.mkdirSync(project.getImagePath('folder'));
    fs.renameSync(project.getImagePath('a.png'), project.getImagePath('folder/a.png'));
    await waitUntil(() => !!project.readSyncData()['./store/folder/a.png']);
    let data = project.readSyncData();
    assert.deepEqual(Object.keys(data), ['./store/b.png', './store/folder/a.png']);
    assert.equal(data['./store/folder/a.png'].cdnId, cdnId);
    assert.equal(data['./store/folder/a.png'].alt, 'text');
    assert.deepEqual(data['./store/folder/a.png'].tags, ['tag']);
    assert.equal(project.uploadsCount, 2);
  });

  testProject('uploads the same content once and deletes it with the last image', async (project) => {
    project.writeImage('a.png', 'same');
    project.writeImage('b.png', 'same');
    project.writeImage('c.png', 'same');
    await project.start();
    await waitUntil(() => Object.keys(project.readSyncData()).length === 3);
    assert.equal(project.uploadsCount, 1);

    await project.call('remove', ['./store/a.png', './store/b.png']);
    assert.equal(project.stored.size, 1);
    await project.call('remove', ['./store/c.png']);
    assert.equal(project.stored.size, 0);
  });

  testProject('does not take an image without a local file for a moved one', async (project) => {
    project.writeImage('a.png', 'a');
    await project.start();
    await waitUntil(() => fs.existsSync(project.syncDataPath));
    await project.stop();
    fs.rmSync(project.getImagePath('a.png'));
    project.writeImage('b.png', 'a');
    await project.start();
    await waitUntil(() => !!project.readSyncData()['./store/b.png']);
    assert.deepEqual(Object.keys(project.readSyncData()), ['./store/a.png', './store/b.png']);
  });

  testProject('does not upload a downloaded image, also when the CDN returns another file', async (project) => {
    project.stored.set('remote', createImage('remote'));
    project.writeSyncData({
      'a.png': {
        cdnId: 'remote',
        sha256: 'hash of the original file',
      },
    });
    await project.start();
    await project.call('fetch', ['./store/a.png']);
    // Longer than the delay of the folder check
    await new Promise((resolve) => setTimeout(resolve, 1500));
    assert.equal(project.readSyncData()['./store/a.png'].cdnId, 'remote');
    assert.match(project.readSyncData()['./store/a.png'].sha256, /^[0-9a-f]{64}$/);
    assert.equal(project.uploadsCount, 0);
  });

  testProject('limits parallel requests and waits when the CDN is busy', async (project) => {
    project.busyResponses = [1];
    for (let i = 0; i < 12; i++) {
      project.writeImage(`${i}.png`, `image ${i}`);
    }
    let startTime = Date.now();
    await project.start();
    await waitUntil(() => Object.keys(project.readSyncData()).length === 12);
    assert.ok(Date.now() - startTime > 1000);
    assert.equal(project.uploadsCount, 12);
    assert.ok(project.maxActiveRequests > 1 && project.maxActiveRequests <= 4, `Parallel requests: ${project.maxActiveRequests}`);
  });

  testProject('does not touch a file with git conflicts', async (project) => {
    let content = '{\n<<<<<<< HEAD\n  "./store/a.png": {}\n=======\n>>>>>>> branch\n}';
    fs.writeFileSync(project.syncDataPath, content);
    project.writeImage('b.png', 'b');
    await project.start();
    await waitUntil(() => project.output.includes('unresolved git conflicts'));
    await assert.rejects(project.call('edit', {
      './store/a.png': {
        alt: 'text',
      },
    }), /unresolved git conflicts/);
    assert.equal(fs.readFileSync(project.syncDataPath, 'utf8'), content);
    assert.equal(project.uploadsCount, 0);
  });

  testProject('keeps changes made in the file by other programs', async (project) => {
    project.writeImage('a.png', 'a');
    await project.start();
    await waitUntil(() => fs.existsSync(project.syncDataPath));
    let data = project.readSyncData();
    data['./store/a.png'].alt = 'from git';
    fs.writeFileSync(project.syncDataPath, JSON.stringify(data));
    project.writeImage('b.png', 'b');
    await waitUntil(() => !!project.readSyncData()['./store/b.png']);
    assert.equal(project.readSyncData()['./store/a.png'].alt, 'from git');
  });

  testProject('does not upload everything again when the sync data file disappears', async (project) => {
    project.writeImage('a.png', 'a');
    await project.start();
    await waitUntil(() => fs.existsSync(project.syncDataPath));
    fs.rmSync(project.syncDataPath);
    project.writeImage('b.png', 'b');
    await waitUntil(() => project.output.includes('sync data file is missing'));
    assert.equal(project.uploadsCount, 1);
  });
});
