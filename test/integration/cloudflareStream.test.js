import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createImage, sendCommand, waitUntil } from './TestProject.js';
import { getTmpDir, testCloudflareVideos } from './testVideos.js';
import { withAgent } from './withAgent.js';

const TMP_DIR = getTmpDir('test-cloudflare-stream');
const VIDEO = './cit-videos/a.mp4';
const TARGET = {
  collectionIndex: '0-video',
};
const SUBTITLES = 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n';

describe('Cloudflare Stream', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testCloudflareVideos(TMP_DIR, 'an upload goes on after a lost connection, then the MP4 file is made', async ({ project, cloudflare, getVideoPath, readVideos }) => {
    let content = crypto.randomBytes(9 * 1024 * 1024);
    cloudflare.lostConnections = 1;
    cloudflare.fileStatus = 'inprogress';
    fs.writeFileSync(getVideoPath('a.mp4'), content);
    await project.start();
    await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
    assert.equal(cloudflare.videos.size, 1);
    let [video] = cloudflare.videos.values();
    assert.ok(cloudflare.files.get(video.uid).equals(content));
    assert.deepEqual([video.name, video.requireSignedURLs, video.thumbnailTimestampPct], ['a', false, .1]);
    assert.deepEqual([readVideos()[VIDEO].state, readVideos()[VIDEO].fileUrl], ['processing', undefined]);

    video.fileStatus = 'ready';
    await waitUntil(() => Boolean(readVideos()[VIDEO].fileUrl));
    let { cdnId, width, state, visibility, posterUrl, fileUrl } = readVideos()[VIDEO];
    let folderUrl = `${cloudflare.config.customerSubdomain}/${video.uid}`;
    assert.deepEqual([cdnId, width, state, visibility], [video.uid, '1920', undefined, 'unlisted']);
    assert.ok(posterUrl.startsWith(`${folderUrl}/thumbnails/thumbnail.jpg?`));
    assert.equal(fileUrl, `${folderUrl}/downloads/default.mp4`);
    assert.equal(cloudflare.requests.filter((request) => request.endsWith('/downloads/default')).length, 1);
  });

  testCloudflareVideos(TMP_DIR, 'a stopped upload leaves no empty video', async ({ project, cloudflare, getVideoPath, readVideos }) => {
    cloudflare.lostConnections = Infinity;
    fs.writeFileSync(getVideoPath('a.mp4'), crypto.randomBytes(9 * 1024 * 1024));
    await project.start();
    await waitUntil(() => cloudflare.files.size === 1);
    fs.rmSync(getVideoPath('a.mp4'));
    await waitUntil(() => cloudflare.videos.size === 0);
    assert.deepEqual(readVideos(), {});
  });

  testCloudflareVideos(TMP_DIR, 'visibility, a frame as the cover and subtitles', async ({ project, cloudflare, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(getVideoPath('a.de.srt'), '1\r\n00:00:01,000 --> 00:00:02,500\r\nHallo\r\n');
    fs.mkdirSync(path.join(project.folder, 'store/covers'));
    fs.writeFileSync(path.join(project.folder, 'store/covers/a.png'), createImage('cover'));
    await project.withDashboard(async (port) => {
      await waitUntil(() => cloudflare.captions.size === 1 && project.stored.size === 1);
      let [video] = cloudflare.videos.values();
      assert.deepEqual([...cloudflare.captions], [[`${video.uid}/de`, 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.500\nHallo\n']]);

      await sendCommand(port, 'SET_COVER', {
        ...TARGET,
        imgPath: VIDEO,
        coverPath: './store/covers/a.png',
        time: 13,
      });
      await waitUntil(() => video.thumbnailTimestampPct === .2);

      await sendCommand(port, 'SET_VISIBILITY', {
        ...TARGET,
        selection: [VIDEO],
        visibility: 'private',
      });
      assert.equal(video.requireSignedURLs, true);
      assert.equal(readVideos()[VIDEO].visibility, 'private');

      await sendCommand(port, 'REMOVE_SUBTITLES', {
        ...TARGET,
        imgPath: VIDEO,
        language: 'de',
      });
      assert.equal(cloudflare.captions.size, 0);
    });
  });

  testCloudflareVideos(TMP_DIR, 'the work starts after the token is added', async ({ project, cloudflare, keyPath, getVideoPath, readVideos }) => {
    fs.rmSync(keyPath);
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    await project.withDashboard(async (port) => {
      let { data } = await sendCommand(port, 'GET_ACCOUNT', TARGET);
      assert.equal(data.isConnected, false);
      assert.match(data.error, /CIT_CLOUDFLARE_STREAM_KEY/);
      fs.writeFileSync(keyPath, 'wrong');
      assert.match((await sendCommand(port, 'SIGN_IN', TARGET)).error, /does not take this API token/);
      fs.writeFileSync(keyPath, cloudflare.key);
      assert.equal((await sendCommand(port, 'SIGN_IN', TARGET)).error, undefined);
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      assert.equal(cloudflare.videos.size, 1);
      let config = await (await fetch(`http://127.0.0.1:${port}/CFG.js`)).text();
      assert.ok(!config.includes(cloudflare.key));
    });
  });

  testCloudflareVideos(TMP_DIR, 'a failed video shows the reason', async ({ project, cloudflare, getVideoPath, readVideos }) => {
    cloudflare.state = 'error';
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    await project.start();
    await waitUntil(() => readVideos()[VIDEO]?.state === 'failed');
    assert.equal(readVideos()[VIDEO].error, 'The file has no video');
  });

  testCloudflareVideos(TMP_DIR, 'lost videos of a large account are found with few requests', async ({ project, cloudflare, dataPath }) => {
    let ids = Array.from({
      length: 1500,
    }, () => cloudflare.addVideo());
    ids.push(crypto.randomBytes(16).toString('hex'));
    fs.writeFileSync(dataPath, JSON.stringify(Object.fromEntries(ids.map((cdnId, i) => [`./cit-videos/${i}.mp4`, {
      cdnId,
      visibility: 'unlisted',
    }]))));
    let { code, output } = await project.runCit('check');
    assert.equal(code, 1);
    assert.match(output, /Missing on Cloudflare Stream: 1\n\s+\.\/cit-videos\/1500\.mp4/);
    assert.ok(cloudflare.requests.length <= 4, cloudflare.requests.join('\n'));
  });

  testCloudflareVideos(TMP_DIR, 'agents get the usual tag, and the player for a video with subtitles', async ({ project, cloudflare, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './widgets/',
    }));
    await withAgent(project, async (call) => {
      let getCode = async () => (await call('cit_video_code', {
        paths: [VIDEO],
      })).data.videos[0];
      let getSettings = async () => {
        let { data: { hash } } = await call('cit_save_widget', {
          type: 'video',
          video: VIDEO,
        });
        return (await call('cit_widgets', {
          hash,
        })).data.settings;
      };
      await call('cit_sync');
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      let folderUrl = `${cloudflare.config.customerSubdomain}/${readVideos()[VIDEO].cdnId}`;
      let { code, note } = await getCode();
      assert.match(code, /^<video /);
      assert.ok(code.includes(`<source src="${folderUrl}/downloads/default.mp4"`));
      assert.equal(note, undefined);
      let { hlsSrc, hlsSubtitles } = await getSettings();
      assert.deepEqual([hlsSrc, hlsSubtitles], [`${folderUrl}/manifest/video.m3u8`, false]);

      fs.writeFileSync(getVideoPath('a.en.vtt'), SUBTITLES);
      await call('cit_sync');
      await waitUntil(() => Boolean(readVideos()[VIDEO].subtitles?.en?.trackId));
      ({ code, note } = await getCode());
      assert.ok(code.startsWith(`<iframe\n  src="${folderUrl}/iframe"`));
      assert.match(note, /because the video has subtitles/);
      assert.equal((await getSettings()).hlsSubtitles, true);
    });
  });
});
