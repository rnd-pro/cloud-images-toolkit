import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { createImage, waitUntil } from './TestProject.js';
import { getTmpDir, testVideos } from './testVideos.js';
import { withAgent } from './withAgent.js';

const TMP_DIR = getTmpDir('test-mcp-videos');
const VIDEO = './cit-videos/tours/pump.mp4';
const SUBTITLES = 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n';

/** @param {(fileName: string) => string} getVideoPath */
function addVideo(getVideoPath) {
  fs.mkdirSync(getVideoPath('tours'));
  fs.writeFileSync(getVideoPath('tours/pump.mp4'), 'first');
}

describe('videos for agents', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testVideos(TMP_DIR, 'an agent uploads, describes and finds a video', async ({ project, youtube, getVideoPath, readVideos }) => {
    addVideo(getVideoPath);
    await withAgent(project, async (call) => {
      await call('cit_sync');
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      let { data: { collections: [{ videos }] } } = await call('cit_collections');
      assert.deepEqual([videos.folder, videos.count, videos.service], ['./cit-videos/', 1, 'YouTube']);

      await call('cit_edit_videos', {
        videos: [
          {
            path: VIDEO,
            alt: ' How the pump works ',
            tags: ['pumps'],
          },
        ],
      });
      fs.writeFileSync(getVideoPath('tours/pump.en.vtt'), SUBTITLES);
      let { data: found } = await call('cit_find_videos', {
        query: 'works',
      });
      assert.deepEqual(found, {
        total: 1,
        videos: [
          {
            path: VIDEO,
            service: 'YouTube',
            alt: 'How the pump works',
            tags: ['pumps'],
            duration: 65,
            visibility: 'unlisted',
            state: 'ready',
            subtitles: ['en'],
          },
        ],
      });

      await call('cit_sync');
      assert.equal([...youtube.captions.values()][0].content, SUBTITLES);

      let { data: { videos: [{ link, code }] } } = await call('cit_video_code', {
        paths: [VIDEO],
      });
      assert.ok(link.includes('video-1') && code.includes('video-1') && code.includes('title="How the pump works"'));

      let { data: overview } = await call('cit_overview');
      assert.deepEqual([overview.images, overview.videoFolder.videos, overview.videoFolder.tags], [0, 1, {
        pumps: 1,
      }]);
      let { data: folder } = await call('cit_overview', {
        folder: overview.videoFolder.subfolders[0].folder,
      });
      assert.deepEqual([folder.videos, folder.videosWithoutSubfolder], [1, 1]);
    });
  });

  testVideos(TMP_DIR, 'an agent chooses a cover and looks at the video', async ({ project, youtube, getVideoPath }) => {
    addVideo(getVideoPath);
    fs.writeFileSync(getVideoPath('tours/pump.en.vtt'), SUBTITLES);
    let image = createImage('frame');
    await withAgent(project, async (call) => {
      await call('cit_sync');
      await waitUntil(() => youtube.captions.size === 1);
      let setCover = (/** @type {string} */ name) => call('cit_set_cover', {
        path: VIDEO,
        image: `./store/${name}`,
      });
      let { isError, data: missing } = await setCover('covers/none.png');
      assert.ok(isError);
      assert.match(missing.error, /no such image/);

      fs.mkdirSync(path.join(project.folder, 'store/covers'));
      project.writeImage('covers/pump.png', 'frame');
      let { data } = await setCover('covers/pump.png');
      assert.deepEqual(data.cover, {
        image: './store/covers/pump.png',
        isWaiting: false,
      });
      assert.ok(youtube.covers.get('video-1').equals(image));

      fs.appendFileSync(getVideoPath('tours/pump.en.vtt'), '\n00:03.000 --> 00:04.000\nAgain\n');
      let { data: view, content } = await call('cit_view_videos', {
        paths: [VIDEO],
      });
      assert.deepEqual([view.localFile, view.subtitles.en], ['current', {
        path: './cit-videos/tours/pump.en.vtt',
        state: 'changed',
      }]);
      assert.ok(Buffer.from(content[1].data, 'base64').equals(image));
    });
  });

  testVideos(TMP_DIR, 'an agent makes a widget from a video', async ({ project, getVideoPath, readVideos }) => {
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './widgets/',
    }));
    addVideo(getVideoPath);
    await withAgent(project, async (call) => {
      await call('cit_sync');
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      let saveWidget = async (/** @type {Record<string, any>} */ input) => {
        let { isError, data } = await call('cit_save_widget', input);
        assert.ok(!isError, data.error);
        return (await call('cit_widgets', {
          hash: data.hash,
        })).data.settings;
      };
      let { youtubeId, coverUrl } = await saveWidget({
        type: 'video',
        video: VIDEO,
      });
      assert.deepEqual([youtubeId, coverUrl], ['video-1', 'https://example.com/video-1/maxres.jpg']);

      fs.mkdirSync(path.join(project.folder, 'store/covers'));
      project.writeImage('covers/pump.png', 'frame');
      await call('cit_set_cover', {
        path: VIDEO,
        image: './store/covers/pump.png',
      });
      let { coverUrl: ownCover } = await saveWidget({
        type: 'video',
        video: VIDEO,
      });
      assert.match(ownCover, /id-1/);

      for (let input of [
        {
          type: 'gallery',
          video: VIDEO,
        },
        {
          type: 'video',
          video: './cit-videos/none.mp4',
        },
      ]) {
        assert.ok((await call('cit_save_widget', input)).isError);
      }
    });
  });

  testVideos(TMP_DIR, 'an agent can not delete, replace or publish a video', async ({ project, youtube, getVideoPath, readVideos }) => {
    project.changeConfig((config) => ({
      ...config,
      allowAgentDelete: true,
    }));
    addVideo(getVideoPath);
    await withAgent(project, async (call, client) => {
      await call('cit_sync');
      await waitUntil(() => readVideos()[VIDEO]?.duration === 65);
      let { tools } = await client.listTools();
      assert.ok(!tools.some(({ name }) => name.includes('delete') && name.includes('video')));
      assert.ok((await call('cit_delete_images', {
        paths: [VIDEO],
      })).isError);
      assert.ok((await call('cit_edit_videos', {
        videos: [
          {
            path: VIDEO,
            visibility: 'public',
          },
        ],
      })).isError);

      fs.writeFileSync(getVideoPath('tours/pump.mp4'), 'changed');
      await call('cit_sync');
      let { data } = await call('cit_check', {
        checkCdn: true,
      });
      assert.deepEqual([data.videos.changed.paths, data.videos.missingOnCdn.count], [[VIDEO], 0]);
      assert.deepEqual([...youtube.videos.keys()], ['video-1']);
      assert.equal(youtube.videos.get('video-1').status.privacyStatus, 'unlisted');
      assert.ok(fs.existsSync(getVideoPath('tours/pump.mp4')));

      youtube.videos.clear();
      let { data: { videos } } = await call('cit_check', {
        checkCdn: true,
      });
      assert.deepEqual(videos.missingOnCdn.paths, [VIDEO]);
    });
  });

  testVideos(TMP_DIR, 'a collection without videos has no tools for them', async ({ project }) => {
    project.changeConfig(({ video, ...config }) => config);
    await withAgent(project, async (call, client) => {
      let { tools } = await client.listTools();
      assert.ok(!tools.some(({ name }) => name.includes('video')));
      assert.equal((await call('cit_collections')).data.collections[0].videos, undefined);
    });
  });
});
