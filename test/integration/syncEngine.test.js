import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { createImage, PROJECT_ROOT, testProject, waitUntil } from './TestProject.js';

const TMP_DIR = path.resolve(PROJECT_ROOT, 'TMP/test-sync-engine');

describe('sync engine', {
  concurrency: 4,
}, () => {
  let removeFolder = () => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  });
  before(removeFolder);
  after(removeFolder);

  testProject(TMP_DIR, 'converts sync data of CIT 1.x without uploads and keeps a backup', async (project) => {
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

  testProject(TMP_DIR, 'uploads a changed image, keeps the old CDN copy and deletes both with the image', async (project) => {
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
      errors: [],
    });
    assert.deepEqual(project.readSyncData(), {});
    assert.equal(project.stored.size, 0);
  });

  testProject(TMP_DIR, 'does not replace a new version from another computer with an old local file', async (project) => {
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

  testProject(TMP_DIR, 'keeps the CDN image, description and tags of a moved file', async (project) => {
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

  testProject(TMP_DIR, 'uploads the same content once and deletes it with the last image', async (project) => {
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

  testProject(TMP_DIR, 'does not take an image without a local file for a moved one', async (project) => {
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

  testProject(TMP_DIR, 'does not upload a downloaded image, also when the CDN returns another file', async (project) => {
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

  testProject(TMP_DIR, 'limits parallel requests and waits when the CDN is busy', async (project) => {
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

  testProject(TMP_DIR, 'does not touch a file with git conflicts', async (project) => {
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

  testProject(TMP_DIR, 'keeps changes made in the file by other programs', async (project) => {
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

  testProject(TMP_DIR, 'does not upload everything again when the sync data file disappears', async (project) => {
    project.writeImage('a.png', 'a');
    await project.start();
    await waitUntil(() => fs.existsSync(project.syncDataPath));
    fs.rmSync(project.syncDataPath);
    project.writeImage('b.png', 'b');
    await waitUntil(() => project.output.includes('sync data file is missing'), () => {
      return `Uploads: ${project.uploadsCount}, output of CIT: ${project.output}`;
    });
    assert.equal(project.uploadsCount, 1);
  });
});
