import { it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import { once } from 'events';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import WebSocket from 'ws';

export const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/** Runs in a separate process: commands come as code, because the config is read from the working folder */
const HOST_SCRIPT = `
import { FolderSync } from '${new URL('../../src/node/FolderSync.js', import.meta.url)}';
import * as videoActions from '${new URL('../../src/node/videoActions.js', import.meta.url)}';
process.on('message', async ({ method, args }) => {
  try {
    process.send({ result: await (videoActions[method] || FolderSync[method].bind(FolderSync))(...args) ?? null });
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
export function createImage(text) {
  return Buffer.concat([PNG, Buffer.from(text)]);
}

/** A temporary project with its own simulated CDN, so tests can run at the same time */
export class TestProject {

  /** Images stored by the CDN: content by ID
   * @type {Map<string, Buffer>} */
  stored = new Map();
  uploadsCount = 0;
  maxActiveRequests = 0;
  /** Pauses in seconds, one for each refused request
   * @type {number[]} */
  busyResponses = [];
  isUploadRefused = false;
  output = '';
  #activeRequests = 0;
  /** @type {import('child_process').ChildProcess | null} */
  #cit = null;
  #cdn = http.createServer((req, res) => this.#respond(req, res));

  /** @param {string} folder */
  constructor(folder) {
    this.folder = folder;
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
      imgUrlTemplate: `${cdnUrl}/{UID}?width={VARIANT}`,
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

    let id = req.url.slice(1).split('?')[0];
    if (req.method === 'POST' && this.isUploadRefused) {
      res.writeHead(413);
      res.end('too large');
    } else if (req.method === 'POST') {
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
    await Promise.race([
      once(this.#cit, 'message'),
      once(this.#cit, 'exit').then(() => {
        throw new Error(`CIT stopped: ${this.output}`);
      }),
    ]);
  }

  async stop() {
    if (this.#cit?.exitCode === null && !this.#cit.signalCode) {
      this.#cit.kill();
      await once(this.#cit, 'exit');
    }
    this.#cit = null;
  }

  /**
   * Runs a command of the command line
   * @param {...string} args
   * @returns {Promise<{ code: number, output: string }>}
   */
  async runCit(...args) {
    let output = '';
    let child = spawn('node', [path.join(PROJECT_ROOT, 'bin/cit.js'), ...args], {
      cwd: this.folder,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    [child.stdout, child.stderr].forEach((stream) => stream.on('data', (data) => {
      output += data;
    }));
    let [code] = await once(child, 'close');
    return {
      code,
      output,
    };
  }

  /**
   * Runs the dashboard server until the end of the callback
   * @param {(port: string) => Promise<void>} run
   * @param {NodeJS.Signals} [signal] - how it is stopped
   */
  async withDashboard(run, signal) {
    let output = '';
    let cit = spawn('node', [path.join(PROJECT_ROOT, 'bin/cit.js')], {
      cwd: this.folder,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    [cit.stdout, cit.stderr].forEach((stream) => stream.on('data', (data) => {
      output += data;
    }));
    try {
      await waitUntil(() => /available at (http:\S+)/.test(output));
      await run(output.match(/available at http:\/\/localhost:(\d+)/)[1]);
    } finally {
      cit.kill(signal);
      await once(cit, 'close');
    }
  }

  /** @param {(config: any) => any} change - returns the new config */
  changeConfig(change) {
    let configPath = path.join(this.folder, 'cit-config.json');
    fs.writeFileSync(configPath, JSON.stringify(change(JSON.parse(fs.readFileSync(configPath, 'utf8')))));
  }

  /**
   * Calls a method of FolderSync or a function for videos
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
 * @param {string} tmpDir
 * @param {string} name
 * @param {(project: TestProject) => Promise<void>} run
 */
export function testProject(tmpDir, name, run) {
  it(name, async () => {
    let project = new TestProject(path.join(tmpDir, name.replaceAll(/\W+/g, '-')));
    try {
      await project.create();
      await run(project);
    } finally {
      await project.destroy();
    }
  });
}

/**
 * @param {string} port - of the dashboard
 * @param {string} cmd
 * @param {any} data
 * @returns {Promise<{ data?: any, error?: string }>}
 */
export function sendCommand(port, cmd, data) {
  return new Promise((resolve, reject) => {
    let ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.on('open', () => ws.send(JSON.stringify({
      cmd,
      id: 1,
      data,
    })));
    ws.on('message', (message) => {
      let answer = JSON.parse(message.toString());
      if (answer.cmd === 'RESULT') {
        resolve(answer.data);
        ws.close();
      }
    });
    ws.on('error', reject);
  });
}

/**
 * @param {() => boolean | Promise<boolean>} condition
 * @param {() => string} [getDetails] - for the message of a timeout
 */
export async function waitUntil(condition, getDetails = () => '') {
  let deadline = Date.now() + 10000;
  while (!await condition()) {
    assert.ok(Date.now() < deadline, `Timeout. ${getDetails()}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
