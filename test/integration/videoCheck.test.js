import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import { sendCommand, waitUntil } from './TestProject.js';
import { getTmpDir, testVideos } from './testVideos.js';

const TMP_DIR = getTmpDir('test-video-check');
const VIDEO = './cit-videos/a.mp4';
const OTHER_VIDEO = './cit-videos/b.mp4';
const SUBTITLES = 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n';

/** @param {string} port */
let check = async (port) => (await sendCommand(port, 'CHECK', {
  collectionIndex: '0-video',
})).data;

describe('check of videos', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testVideos(TMP_DIR, 'a lost video is found and uploaded again', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    fs.writeFileSync(getVideoPath('a.en.vtt'), SUBTITLES);
    fs.writeFileSync(getVideoPath('b.mp4'), 'second');
    await project.withDashboard(async (port) => {
      await waitUntil(() => youtube.captions.size === 1 && readVideos()[OTHER_VIDEO]?.duration === 65);
      let lostId = readVideos()[VIDEO].cdnId;
      await sendCommand(port, 'EDIT', {
        collectionIndex: '0-video',
        update: {
          [VIDEO]: {
            alt: 'A pump',
            tags: ['pumps'],
          },
        },
      });
      assert.deepEqual((await check(port)).missingOnCdn, []);

      youtube.videos.delete(lostId);
      let { missingOnCdn, canUploadAgain } = await check(port);
      assert.deepEqual([missingOnCdn, canUploadAgain], [[VIDEO], [VIDEO]]);
      await sendCommand(port, 'UPLOAD_AGAIN', {
        collectionIndex: '0-video',
        selection: missingOnCdn,
      });
      await waitUntil(() => youtube.captions.size === 2);
      let video = readVideos()[VIDEO];
      assert.deepEqual([video.cdnId, video.alt, video.tags, video.oldVersions], ['video-3', 'A pump', ['pumps'], undefined]);
      assert.equal(youtube.videos.get('video-3').content.toString(), 'first');
      assert.deepEqual((await check(port)).missingOnCdn, []);
    });
  });

  testVideos(TMP_DIR, 'a lost video without a local file can be removed', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    await project.withDashboard(async (port) => {
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      fs.rmSync(getVideoPath('a.mp4'));
      youtube.videos.clear();
      let { missingOnCdn, canUploadAgain } = await check(port);
      assert.deepEqual([missingOnCdn, canUploadAgain], [[VIDEO], []]);
      let { data } = await sendCommand(port, 'REMOVE', {
        collectionIndex: '0-video',
        selection: missingOnCdn,
      });
      assert.equal(data.failed, 0);
      assert.deepEqual(readVideos(), {});
    });
  });

  testVideos(TMP_DIR, 'the command line reports lost and changed videos', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    fs.writeFileSync(getVideoPath('b.mp4'), 'second');
    await project.runCit('sync');
    assert.equal((await project.runCit('check')).code, 0);

    fs.writeFileSync(getVideoPath('b.mp4'), 'changed');
    let changed = await project.runCit('check');
    assert.equal(changed.code, 0, 'the user decides about a changed video');
    assert.match(changed.output, /changed.*\n.*b\.mp4/);

    youtube.videos.delete(readVideos()[VIDEO].cdnId);
    let lost = await project.runCit('check');
    assert.equal(lost.code, 1);
    assert.match(lost.output, /Missing on YouTube: 1\n.*a\.mp4/);

    let offline = await project.runCit('check', '--offline');
    assert.equal(offline.code, 0);
  });

  testVideos(TMP_DIR, 'without a connection no video counts as lost', async ({ project, youtube, getVideoPath }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    await project.runCit('sync');
    youtube.refreshToken = 'refresh-2';
    let { code, output } = await project.runCit('check');
    assert.equal(code, 1);
    assert.match(output, /Not checked: 1/);
    assert.doesNotMatch(output, /Missing/);
  });
});
