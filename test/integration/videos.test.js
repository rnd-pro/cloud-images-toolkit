import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import WebSocket from 'ws';
import { FakeYouTube } from './FakeYouTube.js';
import { PROJECT_ROOT, TestProject, sendCommand, waitUntil } from './TestProject.js';

const TMP_DIR = path.join(PROJECT_ROOT, 'TMP/test-videos');

/**
 * @typedef {Object} VideoTest
 * @property {TestProject} project
 * @property {FakeYouTube} youtube
 * @property {(name: string) => string} getVideoPath
 * @property {() => Record<string, CloudImageDescriptor>} readVideos
 * @property {string} keyPath
 * @property {string} dataPath
 */

/**
 * @param {string} name
 * @param {(test: VideoTest) => Promise<void>} run
 */
function testVideos(name, run) {
  it(name, async () => {
    let project = new TestProject(path.join(TMP_DIR, name.replaceAll(/\W+/g, '-')));
    let youtube = new FakeYouTube();
    let dataPath = path.join(project.folder, 'cit-video-data.json');
    try {
      await project.create();
      await youtube.start();
      project.changeConfig((config) => ({
        ...config,
        video: {
          service: 'youtube',
          apiUrl: youtube.url,
        },
      }));
      fs.mkdirSync(path.join(project.folder, 'cit-videos'));
      let keyPath = path.join(project.folder, 'CIT_YOUTUBE_KEY');
      fs.writeFileSync(keyPath, JSON.stringify({
        ...youtube.client,
        refresh_token: youtube.refreshToken,
      }));
      await run({
        project,
        youtube,
        keyPath,
        dataPath,
        getVideoPath: (fileName) => path.join(project.folder, 'cit-videos', fileName),
        readVideos: () => fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : {},
      });
    } finally {
      await project.destroy();
      youtube.stop();
    }
  });
}

// Every new file is checked for some seconds, so the tests wait for that at the same time
describe('videos', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testVideos('the sign-in stays in the key file', async ({ project, youtube, keyPath }) => {
    fs.writeFileSync(keyPath, JSON.stringify(youtube.client));
    await project.withDashboard(async (port) => {
      let target = {
        collectionIndex: '0-video',
      };
      assert.deepEqual((await sendCommand(port, 'GET_ACCOUNT', target)).data, {
        isConnected: false,
        canSignIn: true,
      });
      let { data } = await sendCommand(port, 'SIGN_IN', target);
      assert.equal((await fetch(data.url)).status, 200);
      await waitUntil(() => JSON.parse(fs.readFileSync(keyPath, 'utf8')).refresh_token === youtube.refreshToken);
      assert.equal(fs.statSync(keyPath).mode & 0o777, 0o600);
      assert.deepEqual((await sendCommand(port, 'GET_ACCOUNT', target)).data, {
        isConnected: true,
        canSignIn: true,
        name: 'Test channel',
      });
      let config = await (await fetch(`http://127.0.0.1:${port}/CFG.js`)).text();
      assert.ok(config.includes('0-video'));
      assert.ok(!/client-secret|refresh-1|access-1/.test(config));
    });
  });

  testVideos('an upload goes on after a lost connection', async ({ project, youtube, getVideoPath, readVideos }) => {
    let content = crypto.randomBytes(9 * 1024 * 1024);
    youtube.lostConnections = 1;
    fs.writeFileSync(getVideoPath('Pump tour.mp4'), content);
    await project.start();
    await waitUntil(() => youtube.videos.size === 1);
    let [video] = youtube.videos.values();
    assert.ok(video.content.equals(content));
    assert.equal(video.snippet.title, 'Pump tour');
    assert.equal(video.status.privacyStatus, 'unlisted');
    await waitUntil(() => readVideos()['./cit-videos/Pump tour.mp4']?.duration === 65);
    let data = readVideos()['./cit-videos/Pump tour.mp4'];
    assert.equal(data.cdnId, video.id);
    assert.equal(data.width, '1920');
    assert.equal(data.state, undefined);
    assert.equal(youtube.uploads.size, 0);
  });

  testVideos('a changed video waits for the user', async ({ project, youtube, getVideoPath, readVideos }) => {
    let imgPath = './cit-videos/a.mp4';
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    await project.start();
    await waitUntil(() => readVideos()[imgPath]?.duration === 65);
    await project.call('setVisibility', [imgPath], 'public', '0-video');
    assert.equal(youtube.videos.get('video-1').status.privacyStatus, 'public');

    fs.writeFileSync(getVideoPath('a.mp4'), 'second');
    let { failed } = await project.call('sync', '0-video');
    assert.equal(failed, 0);
    assert.equal(youtube.videos.size, 1);
    assert.equal((await project.call('getVideos', '0-video'))[imgPath].localFile, 'changed');

    await project.call('uploadChanged', [imgPath], '0-video');
    let { cdnId, visibility, oldVersions } = readVideos()[imgPath];
    assert.equal(cdnId, 'video-2');
    assert.equal(visibility, 'public');
    assert.deepEqual(oldVersions.map((version) => version.cdnId), ['video-1']);
    assert.deepEqual([...youtube.videos.keys()], ['video-1', 'video-2']);
    assert.equal((await project.call('getVideos', '0-video'))[imgPath].localFile, undefined);
  });

  testVideos('a changed video is marked before the uploads', async ({ project, youtube, dataPath, getVideoPath }) => {
    fs.writeFileSync(dataPath, JSON.stringify({
      './cit-videos/a.mp4': {
        cdnId: 'video-0',
        sha256: 'old',
        visibility: 'unlisted',
      },
    }));
    youtube.partPause = 5000;
    await project.withDashboard(async (port) => {
      let ws = new WebSocket(`ws://127.0.0.1:${port}`);
      let updatesCount = 0;
      ws.on('message', (message) => {
        updatesCount += Number(JSON.parse(message.toString()).cmd === 'UPDATE');
      });
      await new Promise((resolve) => ws.on('open', resolve));
      updatesCount = 0;
      fs.writeFileSync(getVideoPath('a.mp4'), 'new');
      fs.writeFileSync(getVideoPath('b.mp4'), 'long');
      await waitUntil(() => updatesCount > 0);
      assert.equal(youtube.videos.size, 0);
      let videos = await (await fetch(`http://127.0.0.1:${port}/video-data/0.json`)).json();
      assert.equal(videos['./cit-videos/a.mp4'].localFile, 'changed');
      ws.close();
    });
  });

  testVideos('changes are shown while another video is uploaded', async ({ project, youtube, dataPath, getVideoPath }) => {
    let imgPath = './cit-videos/a.mp4';
    fs.writeFileSync(dataPath, JSON.stringify({
      [imgPath]: {
        cdnId: 'video-0',
        sha256: 'old',
        visibility: 'unlisted',
      },
    }));
    fs.writeFileSync(getVideoPath('b.mp4'), 'long');
    youtube.partPause = 5000;
    await project.withDashboard(async (port) => {
      await waitUntil(() => youtube.uploads.size === 1);
      fs.writeFileSync(getVideoPath('a.mp4'), 'new');
      let videos;
      do {
        assert.equal(youtube.videos.size, 0);
        videos = await (await fetch(`http://127.0.0.1:${port}/video-data/0.json`)).json();
      } while (videos[imgPath].localFile !== 'changed');
    });
  });

  testVideos('a video is ready while the next one is uploaded', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'first');
    fs.writeFileSync(getVideoPath('b.mp4'), 'second');
    youtube.partPause = 1500;
    await project.start();
    await waitUntil(() => readVideos()['./cit-videos/a.mp4']?.duration === 65);
    assert.equal(youtube.uploads.size, 1);
  });

  testVideos('the command line does not wait for the processing', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    youtube.uploadStatus = 'uploaded';
    let { code } = await project.runCit('sync');
    assert.equal(code, 0);
    assert.equal(readVideos()['./cit-videos/a.mp4'].state, 'processing');
  });

  testVideos('old data does not replace the data of a processed video', async ({ project, getVideoPath, readVideos }) => {
    let imgPath = './cit-videos/a.mp4';
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    await project.withDashboard(async (port) => {
      let ws = new WebSocket(`ws://127.0.0.1:${port}`);
      /** @type {{ cmd: string, data?: any }[]} */
      let messages = [];
      ws.on('message', (message) => messages.push(JSON.parse(message.toString())));
      let getTask = () => messages.findLast(({ cmd, data }) => cmd === 'ACTIVITY' && data.collectionIndex === '0-video' && data.tasks.length)?.data.tasks[0];
      await waitUntil(() => readVideos()[imgPath]?.duration === 65 && getTask()?.state === 'done');
      let later = messages.slice(messages.findLastIndex(({ cmd }) => cmd === 'UPDATE'));
      assert.ok(!later.some(({ data }) => data?.images?.[imgPath]?.state === 'processing'));
      ws.close();
    });
  });

  testVideos('a moved video is not uploaded again', async ({ project, youtube, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    await project.start();
    await waitUntil(() => readVideos()['./cit-videos/a.mp4']?.duration === 65);
    fs.mkdirSync(getVideoPath('new'));
    fs.renameSync(getVideoPath('a.mp4'), getVideoPath('new/b.mp4'));
    await project.call('sync', '0-video');
    assert.deepEqual(Object.keys(readVideos()), ['./cit-videos/new/b.mp4']);
    assert.equal(readVideos()['./cit-videos/new/b.mp4'].cdnId, 'video-1');
    assert.equal(youtube.videos.size, 1);
  });
});
