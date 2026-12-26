import { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { PROJECT_ROOT, createImage, testProject, waitUntil } from './TestProject.js';

const TMP_DIR = path.join(PROJECT_ROOT, 'TMP/test-activity');

/**
 * @param {string} port
 * @param {string} imgPath
 * @param {string} [params]
 */
let getUrl = (port, imgPath, params = '') => `http://127.0.0.1:${port}/local-images/0?path=${encodeURIComponent(imgPath)}${params}`;

/**
 * @param {string} url
 * @param {string} text
 * @param {Record<string, string>} [headers]
 */
let putImage = (url, text, headers) => fetch(url, {
  method: 'PUT',
  headers,
  body: /** @type {BodyInit} */ (createImage(text)),
});

/** @param {string} port */
async function openPage(port) {
  let ws = new WebSocket(`ws://127.0.0.1:${port}`);
  /** @type {Map<string, ActivityTask>} */
  let tasks = new Map();
  /** @type {ActivityUpdate['images']} */
  let images = {};
  ws.addEventListener('message', ({ data: message }) => {
    let { cmd, data } = JSON.parse(message);
    if (cmd === 'ACTIVITY') {
      data.tasks.forEach((/** @type {ActivityTask} */ task) => tasks.set(task.imgPath, task));
      data.removed.forEach((/** @type {string} */ imgPath) => tasks.delete(imgPath));
      Object.assign(images, data.images);
    }
  });
  await new Promise((resolve) => ws.addEventListener('open', resolve));
  return {
    ws,
    tasks,
    images,
  };
}

describe('activity', {
  concurrency: 4,
}, () => {
  let removeFolder = () => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  });
  before(removeFolder);
  after(removeFolder);

  testProject(TMP_DIR, 'shows failed uploads with the reason and repeats them', async (project) => {
    project.isUploadRefused = true;
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      assert.equal((await putImage(getUrl(port, './store/a.png'), 'a')).status, 204);
      await waitUntil(() => page.tasks.get('./store/a.png')?.state === 'waiting');
      await waitUntil(() => page.tasks.get('./store/a.png').state === 'failed');
      assert.equal(page.tasks.get('./store/a.png').error, 'HTTP 413 too large');

      let secondPage = await openPage(port);
      await waitUntil(() => secondPage.tasks.get('./store/a.png')?.state === 'failed');

      project.isUploadRefused = false;
      page.ws.send(JSON.stringify({
        cmd: 'RETRY',
        data: {
          collectionIndex: 0,
          selection: [
            './store/a.png',
          ],
        },
      }));
      await waitUntil(() => page.tasks.get('./store/a.png').state === 'done');
      assert.equal(page.images['./store/a.png'].cdnId, 'id-1');
      page.ws.close();
      secondPage.ws.close();
    });
  });

  testProject(TMP_DIR, 'deletes only files that can not be uploaded', async (project) => {
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      await putImage(getUrl(port, './store/a.png'), 'a');
      await waitUntil(() => page.tasks.get('./store/a.png')?.state === 'done');
      project.isUploadRefused = true;
      await putImage(getUrl(port, './store/b.png'), 'b');
      await waitUntil(() => page.tasks.get('./store/b.png')?.state === 'failed');
      page.ws.send(JSON.stringify({
        cmd: 'DISCARD',
        data: {
          collectionIndex: 0,
          selection: [
            './store/a.png',
            './store/b.png',
            './API_KEY',
          ],
        },
      }));
      await waitUntil(() => !page.tasks.has('./store/b.png'));
      assert.deepEqual(fs.readdirSync(project.getImagePath('')), ['a.png']);
      assert.equal(fs.existsSync(path.join(project.folder, 'API_KEY')), true);
      page.ws.close();
    });
  });

  testProject(TMP_DIR, 'forgets a planned upload when the file is deleted', async (project) => {
    await project.withDashboard(async (port) => {
      let page = await openPage(port);
      await putImage(getUrl(port, './store/a.png'), 'a');
      await waitUntil(() => page.tasks.has('./store/a.png'));
      fs.rmSync(project.getImagePath('a.png'));
      await waitUntil(() => !page.tasks.has('./store/a.png'));
      assert.equal(project.uploadsCount, 0);
      page.ws.close();
    });
  });

  testProject(TMP_DIR, 'replaces an image only when it is asked for', async (project) => {
    await project.withDashboard(async (port) => {
      await putImage(getUrl(port, './store/a.png'), 'old');
      let response = await putImage(getUrl(port, './store/a.png'), 'not uploaded yet');
      assert.equal(response.status, 400);
      assert.match(await response.text(), /already in the collection/);
      await waitUntil(() => project.uploadsCount === 1);
      await waitUntil(() => !!project.readSyncData()['./store/a.png']);

      // The image stays in the collection without its local file
      fs.rmSync(project.getImagePath('a.png'));
      assert.equal((await putImage(getUrl(port, './store/a.png'), 'new')).status, 400);
      assert.equal(fs.existsSync(project.getImagePath('a.png')), false);

      assert.equal((await putImage(getUrl(port, './store/a.png', '&replace=1'), 'new')).status, 204);
      await waitUntil(() => project.readSyncData()['./store/a.png'].cdnId === 'id-2');
      assert.deepEqual(project.readSyncData()['./store/a.png'].oldVersions.map(({ cdnId }) => cdnId), ['id-1']);
      assert.deepEqual([...project.stored.keys()], ['id-1', 'id-2']);
    });
  });

  testProject(TMP_DIR, 'gives access only to images of the folder', async (project) => {
    project.writeImage('a.png', 'a');
    fs.symlinkSync('../API_KEY', project.getImagePath('link.png'));
    fs.writeFileSync(project.getImagePath('notes.txt'), 'private');
    await project.withDashboard(async (port) => {
      let response = await fetch(getUrl(port, './store/a.png'));
      assert.equal(response.headers.get('content-type'), 'image/png');
      assert.match(response.headers.get('content-security-policy'), /sandbox/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), createImage('a'));

      for (let imgPath of ['./API_KEY', './store/../API_KEY', './store/link.png', './store/notes.txt', './store/none.png', path.join(project.folder, 'API_KEY')]) {
        assert.notEqual((await fetch(getUrl(port, imgPath))).status, 200, imgPath);
      }
      for (let imgPath of ['./outside.png', './store/../outside.png', './store/script.js']) {
        assert.equal((await putImage(getUrl(port, imgPath), 'b')).status, 400, imgPath);
        assert.equal(fs.existsSync(path.join(project.folder, imgPath)), false, imgPath);
      }
      assert.equal((await putImage(getUrl(port, './store/b.png'), 'b', {
        Origin: 'https://example.com',
      })).status, 403);
      assert.equal(fs.existsSync(project.getImagePath('b.png')), false);
    });
  });
});
