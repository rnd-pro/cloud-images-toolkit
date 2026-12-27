import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createImage, sendCommand, waitUntil } from './TestProject.js';
import { getTmpDir, testBunnyVideos } from './testVideos.js';
import { withAgent } from './withAgent.js';

const TMP_DIR = getTmpDir('test-bunny-stream');
const VIDEO = './cit-videos/a.mp4';
const VIDEOS_ID = '0-video';

describe('Bunny Stream', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testBunnyVideos(TMP_DIR, 'an upload goes on after a lost connection', async ({ project, bunny, getVideoPath, readVideos }) => {
    let content = crypto.randomBytes(9 * 1024 * 1024);
    bunny.lostConnections = 1;
    fs.writeFileSync(getVideoPath('a.mp4'), content);
    await project.start();
    await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
    assert.equal(bunny.videos.size, 1);
    let [{ guid, title }] = bunny.videos.values();
    assert.ok(bunny.files.get(guid).equals(content));
    assert.equal(title, 'a');
    let { cdnId, width, state, visibility, posterUrl, fileUrl } = readVideos()[VIDEO];
    assert.deepEqual([cdnId, width, state, visibility], [guid, '1920', undefined, 'unlisted']);
    assert.equal(posterUrl, `${bunny.url}/${guid}/thumbnail.jpg`);
    assert.equal(fileUrl, `${bunny.url}/${guid}/play_720p.mp4`);
  });

  testBunnyVideos(TMP_DIR, 'a stopped upload leaves no empty video', async ({ project, bunny, getVideoPath, readVideos }) => {
    bunny.lostConnections = Infinity;
    fs.writeFileSync(getVideoPath('a.mp4'), crypto.randomBytes(9 * 1024 * 1024));
    await project.start();
    await waitUntil(() => bunny.files.size === 1);
    fs.rmSync(getVideoPath('a.mp4'));
    await waitUntil(() => bunny.videos.size === 0);
    assert.deepEqual(readVideos(), {});
  });

  testBunnyVideos(TMP_DIR, 'a video gets its cover and subtitles in the right format', async ({ project, bunny, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(getVideoPath('a.de.srt'), '\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\nHallo, 10,500 Liter\r\n');
    let cover = createImage('cover');
    fs.mkdirSync(path.join(project.folder, 'store/covers'));
    fs.writeFileSync(path.join(project.folder, 'store/covers/a.png'), cover);
    await project.withDashboard(async (port) => {
      await waitUntil(() => bunny.captions.size === 1);
      let { cdnId } = readVideos()[VIDEO];
      assert.deepEqual(bunny.captions.get(`${cdnId}/de`), {
        srclang: 'de',
        label: 'Deutsch',
        content: 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.500\nHallo, 10,500 Liter\n',
      });
      await waitUntil(() => project.stored.size === 1);
      await sendCommand(port, 'SET_COVER', {
        collectionIndex: VIDEOS_ID,
        imgPath: VIDEO,
        coverPath: './store/covers/a.png',
      });
      await waitUntil(() => bunny.covers.has(cdnId));
      assert.ok(bunny.covers.get(cdnId).equals(cover));

      await sendCommand(port, 'REMOVE_SUBTITLES', {
        collectionIndex: VIDEOS_ID,
        imgPath: VIDEO,
        language: 'de',
      });
      assert.equal(bunny.captions.size, 0);
      assert.ok(!fs.existsSync(getVideoPath('a.de.srt')));
    });
  });

  testBunnyVideos(TMP_DIR, 'the work starts after the key is added', async ({ project, bunny, keyPath, getVideoPath, readVideos }) => {
    fs.rmSync(keyPath);
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    let target = {
      collectionIndex: VIDEOS_ID,
    };
    await project.withDashboard(async (port) => {
      let { data } = await sendCommand(port, 'GET_ACCOUNT', target);
      assert.equal(data.isConnected, false);
      assert.match(data.error, /CIT_BUNNY_STREAM_KEY/);
      fs.writeFileSync(keyPath, 'wrong');
      assert.match((await sendCommand(port, 'SIGN_IN', target)).error, /does not take this API key/);
      fs.writeFileSync(keyPath, bunny.key);
      assert.equal((await sendCommand(port, 'SIGN_IN', target)).error, undefined);
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      assert.equal(bunny.videos.size, 1);
      let config = await (await fetch(`http://127.0.0.1:${port}/CFG.js`)).text();
      assert.ok(!config.includes(bunny.key));
    });
  });

  testBunnyVideos(TMP_DIR, 'a failed video shows the reason', async ({ project, bunny, getVideoPath, readVideos }) => {
    bunny.status = 5;
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    await project.start();
    await waitUntil(() => readVideos()[VIDEO]?.state === 'failed');
    assert.equal(readVideos()[VIDEO].error, 'The file has no video');
  });

  testBunnyVideos(TMP_DIR, 'lost videos of a large library are found with few requests', async ({ project, bunny, dataPath }) => {
    let ids = Array.from({
      length: 150,
    }, () => bunny.addVideo());
    ids.push(crypto.randomUUID());
    fs.writeFileSync(dataPath, JSON.stringify(Object.fromEntries(ids.map((cdnId, i) => [`./cit-videos/${i}.mp4`, {
      cdnId,
      visibility: 'unlisted',
    }]))));
    let { code, output } = await project.runCit('check');
    assert.equal(code, 1);
    assert.match(output, /Missing on Bunny Stream: 1\n\s+\.\/cit-videos\/150\.mp4/);
    assert.ok(bunny.requests.length <= 4, bunny.requests.join('\n'));
  });

  testBunnyVideos(TMP_DIR, 'a file with videos of another service is refused', async ({ project, dataPath }) => {
    await project.withDashboard(async (port) => {
      fs.writeFileSync(dataPath, JSON.stringify({
        [VIDEO]: {
          cdnId: 'aqz-KE-bpKQ',
        },
      }));
      let [profile] = [JSON.parse(fs.readFileSync(path.join(project.folder, 'cit-config.json'), 'utf8'))].flat();
      let { data: [{ fields }] } = await sendCommand(port, 'SAVE_CONFIG', {
        profiles: {
          0: {
            ...profile,
            name: 'new',
          },
        },
      });
      assert.match(fields['video.syncDataPath'], /YouTube/);
    });
  });

  testBunnyVideos(TMP_DIR, 'agents get the usual tag and a widget with subtitles', async ({ project, bunny, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(getVideoPath('a.en.vtt'), 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n');
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './widgets/',
    }));
    await withAgent(project, async (call) => {
      await call('cit_sync');
      await waitUntil(() => Boolean(readVideos()[VIDEO]?.subtitles?.en?.trackId));
      let folderUrl = `${bunny.url}/${readVideos()[VIDEO].cdnId}`;
      let { data: { videos: [{ code, note }] } } = await call('cit_video_code', {
        paths: [VIDEO],
      });
      assert.equal(note, undefined);
      assert.equal(code, [
        '<video controls preload="none"',
        `  poster="${folderUrl}/thumbnail.jpg"`,
        '  crossorigin="anonymous"',
        '  style="width: 100%; aspect-ratio: 16/9;">',
        `  <source src="${folderUrl}/play_720p.mp4" type="video/mp4">`,
        `  <track kind="subtitles" srclang="en" label="English" src="${folderUrl}/captions/en.vtt">`,
        '</video>',
      ].join('\n'));

      let { data: { hash } } = await call('cit_save_widget', {
        type: 'video',
        video: VIDEO,
      });
      let { data: { settings: { hlsSrc, tracks } } } = await call('cit_widgets', {
        hash,
      });
      assert.equal(hlsSrc, `${folderUrl}/playlist.m3u8`);
      assert.deepEqual(tracks.map((/** @type {any} */ { src }) => src), [`${folderUrl}/captions/en.vtt`]);
    });
  });

  testBunnyVideos(TMP_DIR, 'without MP4 files the code has the player and the reason', async ({ project, bunny, getVideoPath, readVideos }) => {
    bunny.hasMP4Fallback = false;
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    await withAgent(project, async (call) => {
      await call('cit_sync');
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      let { data: { videos: [{ code, note }] } } = await call('cit_video_code', {
        paths: [VIDEO],
      });
      assert.match(code, /^<iframe\s+src="https:\/\/player\.mediadelivery\.net\/embed\/123\//);
      assert.match(note, /MP4 Fallback/);
    });
  });
});
