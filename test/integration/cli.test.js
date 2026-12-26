import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'child_process';
import { once } from 'events';
import fs from 'fs';
import path from 'path';
import { createImage, PROJECT_ROOT, testProject, waitUntil } from './TestProject.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-cli');

/**
 * @param {import('./TestProject.js').TestProject} project
 * @param {(url: string) => Promise<void>} run
 */
async function withDashboard(project, run) {
  let cit = spawn('node', [path.join(PROJECT_ROOT, 'bin/cit.js')], {
    cwd: project.folder,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  [cit.stdout, cit.stderr].forEach((stream) => stream.on('data', (data) => {
    output += data;
  }));
  try {
    await waitUntil(() => /available at (http:\S+)/.test(output));
    await run(output.match(/available at http:\/\/localhost(:\d+)/)[1]);
  } finally {
    cit.kill();
    await once(cit, 'close');
  }
}

/** @param {string} folder */
function readFolder(folder) {
  return Object.fromEntries(fs.readdirSync(folder, {
    recursive: true,
    encoding: 'utf8',
  }).filter((name) => {
    return fs.statSync(path.join(folder, name)).isFile();
  }).map((name) => [name, fs.readFileSync(path.join(folder, name), 'latin1')]));
}

describe('command line', {
  concurrency: 4,
}, () => {
  let removeFolder = () => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  });
  before(removeFolder);
  after(removeFolder);

  testProject(TMP_DIR, 'init creates only what is missing', async (project) => {
    ['cit-config.json', 'API_KEY'].forEach((name) => fs.rmSync(path.join(project.folder, name)));
    fs.rmdirSync(path.join(project.folder, 'store'));
    fs.writeFileSync(path.join(project.folder, '.gitignore'), 'node_modules');

    assert.equal((await project.runCit('init', 'unknown')).code, 1);
    assert.deepEqual(fs.readdirSync(project.folder), ['.gitignore']);

    assert.equal((await project.runCit('init', 'cloudinary')).code, 0);
    let config = JSON.parse(fs.readFileSync(path.join(project.folder, 'cit-config.json'), 'utf8'));
    assert.equal(config.cdn, 'cloudinary');
    assert.equal(config.imgUrlTemplate, undefined);
    assert.ok(fs.existsSync(path.join(project.folder, 'cit-store')));
    assert.equal(fs.readFileSync(path.join(project.folder, '.gitignore'), 'utf8'), 'node_modules\ncit-store/\nCIT_API_KEY\n');

    let files = readFolder(project.folder);
    assert.equal((await project.runCit('init', 'bunny')).code, 0);
    assert.deepEqual(readFolder(project.folder), files);
  });

  testProject(TMP_DIR, 'sync uploads images once and reports failures', async (project) => {
    project.writeImage('a.png', 'a');
    let result = await project.runCit('sync');
    assert.equal(result.code, 0, result.output);
    assert.match(result.output, /Updated images: 1, failed: 0/);
    assert.equal(project.readSyncData()['./store/a.png'].cdnId, 'id-1');

    result = await project.runCit('sync');
    assert.equal(result.code, 0);
    assert.match(result.output, /Updated images: 0, failed: 0/);
    assert.equal(project.uploadsCount, 1);

    fs.writeFileSync(project.syncDataPath, '{');
    result = await project.runCit('sync');
    assert.equal(result.code, 1);
    assert.match(result.output, /sync data file is damaged/);
  });

  testProject(TMP_DIR, 'sync works without the image folder', async (project) => {
    fs.rmdirSync(path.join(project.folder, 'store'));
    let { code, output } = await project.runCit('sync');
    assert.equal(code, 0, output);
  });

  testProject(TMP_DIR, 'sync does not upload twice when the dashboard is open', async (project) => {
    await withDashboard(project, async (port) => {
      let names = ['a.png', 'b.png', 'c.png'];
      names.forEach((name) => project.writeImage(name, name));
      let { code, output } = await project.runCit('sync');
      assert.equal(code, 0, output);
      assert.match(output, new RegExp(`dashboard is open at http://127.0.0.1${port}`));
      assert.match(output, /Updated images: 3, failed: 0/);
      // The images are in the sync data when the command ends, so a git hook can commit them
      assert.equal(Object.keys(project.readSyncData()).length, 3);
      // Longer than the delay of the folder check in the dashboard
      await new Promise((resolve) => setTimeout(resolve, 1500));
      assert.equal(project.uploadsCount, 3);

      assert.match((await project.runCit()).output, new RegExp(`already open at http://127.0.0.1${port}`));
    });
    assert.doesNotMatch((await project.runCit('sync')).output, /dashboard is open/);
  });

  testProject(TMP_DIR, 'check finds problems and changes nothing', async (project) => {
    project.stored.set('good', createImage('good'));
    project.writeSyncData({
      'good.png': {
        cdnId: 'good',
      },
      'a-gone.png': {
        cdnId: 'gone',
      },
    });
    project.writeImage('new.png', 'new');
    let files = readFolder(project.folder);

    let { code, output } = await project.runCit('check');
    assert.equal(code, 1);
    assert.match(output, /Images: 2, without a local file: 2/);
    assert.match(output, /Not uploaded.*: 1\n\s+\.\/store\/new\.png/);
    assert.match(output, /Missing on the CDN: 1\n\s+\.\/store\/a-gone\.png/);

    output = (await project.runCit('check', '--offline')).output;
    assert.match(output, /Not uploaded/);
    assert.doesNotMatch(output, /Missing on the CDN/);
    assert.deepEqual(readFolder(project.folder), files);
    assert.equal(project.uploadsCount, 0);

    fs.rmSync(project.getImagePath('new.png'));
    assert.equal((await project.runCit('check', '--offline')).code, 0);
  });

  testProject(TMP_DIR, 'refuses unknown commands and does not ask questions without a terminal', async (project) => {
    let result = await project.runCit('synk');
    assert.equal(result.code, 1);
    assert.match(result.output, /Unknown command: synk[^]*Usage/);
    assert.equal((await project.runCit('sync', '--force')).code, 1);
    assert.equal((await project.runCit('--help')).code, 0);

    fs.rmSync(path.join(project.folder, 'cit-config.json'));
    for (let args of [[], ['sync'], ['check']]) {
      result = await project.runCit(...args);
      assert.equal(result.code, 1);
      assert.match(result.output, /config not found[^]*cit init/);
    }
  });
});
