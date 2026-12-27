import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { createImage, sendCommand, waitUntil } from './TestProject.js';
import { getTmpDir, testVideos } from './testVideos.js';

const TMP_DIR = getTmpDir('test-video-covers');
const VIDEO = './cit-videos/a.mp4';

/**
 * @param {string} port
 * @param {string} [coverPath]
 * @param {number} [time]
 */
let setCover = (port, coverPath, time) => sendCommand(port, 'SET_COVER', {
  collectionIndex: '0-video',
  imgPath: VIDEO,
  coverPath,
  time,
});

/**
 * @param {import('./TestProject.js').TestProject} project
 * @param {string} content
 * @returns {Buffer}
 */
function saveCover(project, content) {
  let image = createImage(content);
  fs.mkdirSync(path.join(project.folder, 'store/covers'), {
    recursive: true,
  });
  fs.writeFileSync(path.join(project.folder, 'store/covers/a.png'), image);
  return image;
}

describe('video covers', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testVideos(TMP_DIR, 'the dashboard gets parts of a local video', async ({ project, getVideoPath }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), '0123456789');
    fs.writeFileSync(path.join(project.folder, 'secret.mp4'), 'secret');
    await project.withDashboard(async (port) => {
      let load = (/** @type {string} */ imgPath, /** @type {string} */ range = '') => fetch(`http://127.0.0.1:${port}/local-images/0-video?path=${encodeURIComponent(imgPath)}`, {
        headers: range && {
          Range: range,
        } || {},
      });
      let answers = {
        'bytes=2-4': [206, 'bytes 2-4/10', '234'],
        'bytes=7-': [206, 'bytes 7-9/10', '789'],
        'bytes=8-100': [206, 'bytes 8-9/10', '89'],
        'bytes=-3': [206, 'bytes 7-9/10', '789'],
        'bytes=10-': [416, 'bytes */10', ''],
        '': [200, null, '0123456789'],
      };
      for (let [range, answer] of Object.entries(answers)) {
        let response = await load(VIDEO, range);
        assert.deepEqual([response.status, response.headers.get('content-range'), await response.text()], answer);
      }
      assert.equal((await load('./cit-videos/b.mp4')).status, 404);
      assert.equal((await load('./cit-videos/../secret.mp4')).status, 400);
    });
  });

  testVideos(TMP_DIR, 'a new video keeps the cover', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    await project.withDashboard(async (port) => {
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      let image = saveCover(project, 'cover');
      await setCover(port, './store/covers/a.png', 18);
      assert.ok(youtube.covers.get('video-1').equals(image));
      assert.deepEqual(readVideos()[VIDEO].cover, {
        cdnId: 'id-1',
        time: 18,
        videoId: 'video-1',
      });

      fs.writeFileSync(getVideoPath('a.mp4'), 'second');
      await sendCommand(port, 'UPLOAD_CHANGED', {
        collectionIndex: '0-video',
        selection: [VIDEO],
      });
      await waitUntil(() => youtube.covers.has('video-2'));
      assert.ok(youtube.covers.get('video-2').equals(image));
      await waitUntil(() => readVideos()[VIDEO].cover.videoId === 'video-2');
    });
  });

  testVideos(TMP_DIR, 'a cover waits for the processing', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    youtube.uploadStatus = 'uploaded';
    await project.withDashboard(async (port) => {
      await waitUntil(() => readVideos()[VIDEO]?.state === 'processing');
      saveCover(project, 'old');
      await setCover(port, './store/covers/a.png');
      let image = saveCover(project, 'new');
      await setCover(port, './store/covers/a.png');
      assert.equal(youtube.covers.size, 0);
      youtube.uploadStatus = 'processed';
      await waitUntil(() => youtube.covers.size === 1);
      assert.ok(youtube.covers.get('video-1').equals(image));
    });
  });

  testVideos(TMP_DIR, 'a refused cover can be sent again', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    saveCover(project, 'cover');
    youtube.coverError = 'forbidden';
    await project.withDashboard(async (port) => {
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      await setCover(port, './store/covers/a.png', 1.5);
      let { cover } = readVideos()[VIDEO];
      assert.match(cover.error, /verified/);
      assert.equal(cover.videoId, 'video-1');

      youtube.coverError = '';
      await setCover(port);
      assert.ok(youtube.covers.has('video-1'));
      assert.deepEqual(readVideos()[VIDEO].cover, {
        cdnId: 'id-1',
        time: 1.5,
        videoId: 'video-1',
      });
    });
  });
});
