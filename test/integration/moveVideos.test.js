import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { sendCommand, waitUntil } from './TestProject.js';
import { getTmpDir, testBunnyVideos, testCloudflareVideos, testVideos } from './testVideos.js';

const TMP_DIR = getTmpDir('test-move-videos');
const VIDEO = './cit-videos/a.mp4';
const LOST_FILE = './cit-videos/b.mp4';
const TARGET = {
  collectionIndex: '0-video',
};
const YOUTUBE_ID = 'aqz-KE-bpKQ';
const OTHER_YOUTUBE_ID = 'dQw4w9WgXcQ';
const SUBTITLES = 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n';

/** @param {string} text */
let getHash = (text) => crypto.createHash('sha256').update(text).digest('hex');

/**
 * @param {string} cdnId
 * @param {object} [data]
 */
let createVideo = (cdnId, data) => ({
  cdnId,
  uploadDate: '2026-12-01T10:00:00Z',
  imageName: 'a.mp4',
  srcFormat: 'MP4',
  alt: 'A pump',
  tags: ['pump'],
  sha256: getHash('content'),
  visibility: 'unlisted',
  duration: 65,
  ...data,
});

/** @param {string} filePath */
let readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));

describe('videos move to another service', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testBunnyVideos(TMP_DIR, 'the texts stay, the old video stays on its service', async ({ project, bunny, dataPath, getVideoPath, readVideos }) => {
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(getVideoPath('a.en.vtt'), SUBTITLES);
    fs.writeFileSync(dataPath, JSON.stringify({
      [VIDEO]: createVideo(YOUTUBE_ID, {
        visibility: 'private',
        subtitles: {
          en: {
            type: 'vtt',
            sha256: getHash(SUBTITLES),
            videoId: YOUTUBE_ID,
            trackId: 'track',
          },
        },
      }),
      [LOST_FILE]: createVideo(OTHER_YOUTUBE_ID, {
        sha256: getHash('other'),
      }),
    }));
    await project.withDashboard(async (port) => {
      await sendCommand(port, 'SYNC', TARGET);
      let { data: report } = await sendCommand(port, 'CHECK', TARGET);
      assert.deepEqual([report.missingOnCdn, report.notMoved], [[], [VIDEO, LOST_FILE]]);
      assert.equal(bunny.videos.size, 0);

      await sendCommand(port, 'MOVE_VIDEOS', {
        ...TARGET,
        selection: [VIDEO, LOST_FILE],
      });
      await waitUntil(() => bunny.captions.size === 1);
      let { [VIDEO]: video, [LOST_FILE]: other } = readVideos();
      let [{ guid }] = bunny.videos.values();
      assert.deepEqual([video.cdnId, video.alt, video.tags, video.visibility], [guid, 'A pump', ['pump'], 'unlisted']);
      assert.deepEqual(video.oldVersions.map(({ cdnId }) => cdnId), [YOUTUBE_ID]);
      assert.equal(other.cdnId, OTHER_YOUTUBE_ID);
      assert.equal(bunny.videos.size, 1);

      // Nothing is sent to the connected service about the videos of the other one
      await sendCommand(port, 'REMOVE', {
        ...TARGET,
        selection: [VIDEO, LOST_FILE],
      });
      assert.deepEqual(readVideos(), {});
      assert.equal(bunny.videos.size, 0);
      assert.deepEqual(bunny.requests.filter((request) => request.includes(YOUTUBE_ID) || request.includes(OTHER_YOUTUBE_ID)), []);
    });
  });

  testBunnyVideos(TMP_DIR, 'a video that comes back is not uploaded again', async ({ project, bunny, dataPath, getVideoPath, readVideos }) => {
    let guid = bunny.addVideo();
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(dataPath, JSON.stringify({
      [VIDEO]: createVideo(YOUTUBE_ID, {
        posterUrl: 'https://example.com/old.jpg',
        oldVersions: [
          {
            cdnId: guid,
            uploadDate: '2026-11-01T10:00:00Z',
            sha256: getHash('content'),
          },
        ],
      }),
    }));
    await project.withDashboard(async (port) => {
      await sendCommand(port, 'MOVE_VIDEOS', {
        ...TARGET,
        selection: [VIDEO],
      });
      await waitUntil(() => Boolean(readVideos()[VIDEO].fileUrl));
      let video = readVideos()[VIDEO];
      assert.deepEqual([video.cdnId, video.oldVersions.length, bunny.videos.size], [guid, 1, 1]);
      assert.equal(video.posterUrl, `${bunny.url}/${guid}/thumbnail.jpg`);
    });
  });

  testVideos(TMP_DIR, 'widgets and stories get the new video', async ({ project, youtube, dataPath, getVideoPath, readVideos }) => {
    let guid = crypto.randomUUID();
    let folder = path.join(project.folder, 'widgets');
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './widgets/',
    }));
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(dataPath, JSON.stringify({
      [VIDEO]: createVideo(guid),
    }));
    let widget = {
      imsType: 'video',
      version: '1.6.0',
      autoplay: true,
      hlsSrc: `https://my-zone.b-cdn.net/${guid}/playlist.m3u8`,
      coverUrl: `https://my-zone.b-cdn.net/${guid}/thumbnail.jpg`,
    };
    let otherWidget = {
      ...widget,
      hlsSrc: 'https://example.com/other.m3u8',
    };
    fs.mkdirSync(path.join(folder, 'stories/tour'), {
      recursive: true,
    });
    fs.writeFileSync(path.join(folder, 'first.json'), JSON.stringify(widget));
    fs.writeFileSync(path.join(folder, 'second.json'), JSON.stringify(otherWidget));
    fs.writeFileSync(path.join(folder, 'stories/tour/story.json'), JSON.stringify({
      name: 'Tour',
      scenes: [
        {
          id: 'one',
          name: 'One',
          widget: 'first',
          spots: [
            {
              id: 'spot',
              name: 'Open',
              scene: 'two',
              positions: {
                10: { x: .1, y: .1 },
                2: { x: .3, y: .4 },
              },
              ranges: [[2, 10]],
            },
          ],
        },
        {
          id: 'two',
          name: 'Two',
          widget: 'second',
          spots: [],
        },
      ],
    }));
    await project.withDashboard(async (port) => {
      await sendCommand(port, 'MOVE_VIDEOS', {
        ...TARGET,
        selection: [VIDEO],
      });
      await waitUntil(() => readVideos()[VIDEO].cdnId !== guid && !readVideos()[VIDEO].state);
      assert.equal(youtube.videos.size, 1);
      let { cdnId } = readVideos()[VIDEO];
      let { data } = await sendCommand(port, 'UPDATE_WIDGETS', TARGET);
      assert.deepEqual(data, {
        widgets: 1,
        stories: 1,
      });

      let changed = readJson(path.join(folder, 'first.json'));
      assert.deepEqual([changed.youtubeId, changed.hlsSrc, changed.autoplay], [cdnId, '', true]);
      assert.ok(changed.coverUrl.includes(cdnId));
      assert.notEqual(changed.version, '1.6.0');
      assert.deepEqual(readJson(path.join(folder, 'second.json')), otherWidget);

      let [{ spots: [spot] }] = readJson(path.join(folder, 'stories/tour/story.json')).scenes;
      assert.deepEqual([spot.x, spot.y, spot.positions, spot.ranges], [.3, .4, undefined, undefined]);
      assert.equal(readJson(path.join(folder, 'stories/tour/start.json')).youtubeId, cdnId);
      assert.deepEqual((await sendCommand(port, 'UPDATE_WIDGETS', TARGET)).data, {
        widgets: 0,
        stories: 0,
      });
    });
  });

  testCloudflareVideos(TMP_DIR, 'private videos stay private, public ones become unlisted', async ({ project, cloudflare, dataPath, getVideoPath, readVideos }) => {
    let otherPath = './cit-videos/b.mp4';
    fs.writeFileSync(getVideoPath('a.mp4'), 'content');
    fs.writeFileSync(getVideoPath('b.mp4'), 'other');
    fs.writeFileSync(dataPath, JSON.stringify({
      [VIDEO]: createVideo(YOUTUBE_ID, {
        visibility: 'private',
      }),
      [otherPath]: createVideo(OTHER_YOUTUBE_ID, {
        sha256: getHash('other'),
        visibility: 'public',
      }),
    }));
    await project.withDashboard(async (port) => {
      await sendCommand(port, 'MOVE_VIDEOS', {
        ...TARGET,
        selection: [VIDEO, otherPath],
      });
      await waitUntil(() => Object.values(readVideos()).every(({ duration, fileUrl }) => duration && fileUrl));
      let { [VIDEO]: video, [otherPath]: other } = readVideos();
      assert.deepEqual([video.visibility, other.visibility], ['private', 'unlisted']);
      assert.equal(cloudflare.videos.get(video.cdnId).requireSignedURLs, true);
      assert.equal(cloudflare.videos.get(other.cdnId).requireSignedURLs, false);
    });
  });
});
