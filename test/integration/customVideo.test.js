import { after, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { sendCommand, testProject, waitUntil } from './TestProject.js';
import { getTmpDir, testBunnyVideos } from './testVideos.js';
import { withAgent } from './withAgent.js';

const TMP_DIR = getTmpDir('test-custom-video');
const VIDEO = './cit-videos/a.mp4';
const TARGET = {
  collectionIndex: '0-video',
};

/** The files are in a folder. The IDs look like the ones of Bunny Stream */
const STORAGE = `
import fs from 'fs';

export default {
  name: 'My storage',
  async upload({ filePath, title, onProgress }, { apiKey, video }) {
    let cdnId = crypto.randomUUID();
    fs.mkdirSync('storage', { recursive: true });
    fs.copyFileSync(filePath, 'storage/' + cdnId + '.mp4');
    fs.appendFileSync('storage/log.txt', JSON.stringify([title, apiKey, video.zone]) + '\\n');
    onProgress(1);
    return { cdnId };
  },
  async getInfo(cdnIds, { video }) {
    return Object.fromEntries(cdnIds.filter((id) => fs.existsSync('storage/' + id + '.mp4')).map((id) => [id, {
      duration: 5,
      fileUrl: 'https://' + video.zone + '/' + id + '.mp4',
    }]));
  },
  async remove({ cdnId }) {
    fs.rmSync('storage/' + cdnId + '.mp4', { force: true });
  },
};
`;

/** All optional parts, the calls are in the log */
const FULL_SERVICE = `
import fs from 'fs';

let log = (...values) => fs.appendFileSync('log.txt', JSON.stringify(values) + '\\n');

export default {
  name: 'My service',
  applyDefaults(cfg) {
    cfg.pageUrlTemplate = 'https://video.example.com/watch/{UID}';
    cfg.playerUrlTemplate = 'https://video.example.com/embed/{UID}';
    cfg.subtitlesUrlTemplate = 'https://video.example.com/{UID}/{LANGUAGE}.vtt';
    cfg.widgetFields = { hlsSrc: 'https://video.example.com/{UID}/stream.m3u8' };
  },
  async getAccount() {
    return { name: 'Team' };
  },
  async upload() {
    return { cdnId: 'first' };
  },
  async getInfo() {
    return { first: { posterUrl: 'https://video.example.com/poster.jpg' } };
  },
  async setVisibility(cdnId, visibility) {
    log('visibility', cdnId, visibility);
  },
  async setCover(cdnId, { readImage }) {
    log('cover', cdnId, (await readImage()).length > 0);
  },
  async setSubtitles(cdnId, { language }) {
    log('subtitles', cdnId, language);
  },
  async removeSubtitles(trackId) {
    log('no subtitles', trackId);
  },
  async remove({ cdnId }) {
    log('removed', cdnId);
  },
};
`;

/**
 * @param {import('./TestProject.js').TestProject} project
 * @param {string} code - of the module
 */
function setModule(project, code) {
  fs.writeFileSync(path.join(project.folder, 'my-video.js'), code);
  project.changeConfig((config) => ({
    ...config,
    video: {
      ...config.video,
      service: './my-video.js',
      apiKeyPath: undefined,
      zone: 'files.example.com',
    },
  }));
}

/** @param {import('./TestProject.js').TestProject} project */
function createTools(project) {
  let folder = path.join(project.folder, 'cit-videos');
  let dataPath = path.join(project.folder, 'cit-video-data.json');
  fs.mkdirSync(folder, {
    recursive: true,
  });
  return {
    write: (/** @type {string} */ name, /** @type {string} */ text) => fs.writeFileSync(path.join(folder, name), text),
    readVideos: () => /** @type {Record<string, CloudImageDescriptor>} */ (fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : {}),
    getStored: () => {
      let storage = path.join(project.folder, 'storage');
      return fs.existsSync(storage) ? fs.readdirSync(storage).filter((name) => name.endsWith('.mp4')) : [];
    },
    readLog: () => fs.readFileSync(path.join(project.folder, 'log.txt'), 'utf8').trim().split('\n').map((line) => JSON.parse(line)),
  };
}

describe('Videos on an own service', {
  concurrency: true,
}, () => {
  after(() => fs.rmSync(TMP_DIR, {
    recursive: true,
    force: true,
  }));

  testProject(TMP_DIR, 'a small module is enough for a storage of files', async (project) => {
    let { write, readVideos, getStored } = createTools(project);
    setModule(project, STORAGE);
    fs.writeFileSync(path.join(project.folder, 'CIT_VIDEO_KEY'), 'video key');
    write('a.mp4', 'content');
    write('a.en.vtt', 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Boolean(readVideos()[VIDEO]?.duration && readVideos()[VIDEO].subtitles));
      let { cdnId, service, visibility, state, fileUrl, subtitles } = readVideos()[VIDEO];
      assert.deepEqual([service, visibility, state, fileUrl], ['My storage', 'unlisted', undefined, `https://files.example.com/${cdnId}.mp4`]);
      assert.match(subtitles.en.error, /My storage takes no subtitles/);
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(project.folder, 'storage/log.txt'), 'utf8')), ['a', 'video key', 'files.example.com']);
      let { data: report } = await sendCommand(port, 'CHECK', TARGET);
      assert.deepEqual([report.service, report.missingOnCdn, report.notMoved], ['My storage', [], []]);
      let config = await (await fetch(`http://127.0.0.1:${port}/CFG.js`)).text();
      assert.ok(!config.includes('video key'));
    });
    await withAgent(project, async (call) => {
      let { data: { videos: [{ code, link }] } } = await call('cit_video_code', {
        paths: [VIDEO],
      });
      assert.match(code, /<video controls[^]+<source src="https:\/\/files\.example\.com\//);
      assert.equal(link, undefined);
      assert.equal((await call('cit_find_videos')).data.videos[0].service, 'My storage');
    });
    await project.withDashboard(async (port) => {
      await sendCommand(port, 'REMOVE', {
        ...TARGET,
        selection: [VIDEO],
      });
      assert.deepEqual([readVideos(), getStored()], [{}, []]);
    });
  });

  testProject(TMP_DIR, 'a module can have everything that the built-in services have', async (project) => {
    let { write, readVideos, readLog } = createTools(project);
    setModule(project, FULL_SERVICE);
    write('a.mp4', 'content');
    write('a.en.vtt', 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello\n');
    project.writeImage('cover.png', 'cover');
    await project.withDashboard(async (port) => {
      await waitUntil(() => Boolean(readVideos()[VIDEO]?.subtitles) && Object.keys(project.readSyncData()).length === 1);
      assert.equal((await sendCommand(port, 'GET_ACCOUNT', TARGET)).data.name, 'Team');
      await sendCommand(port, 'SET_VISIBILITY', {
        ...TARGET,
        selection: [VIDEO],
        visibility: 'private',
      });
      await sendCommand(port, 'SET_COVER', {
        ...TARGET,
        imgPath: VIDEO,
        coverPath: './store/cover.png',
      });
      await waitUntil(() => readVideos()[VIDEO].cover?.videoId === 'first');
      assert.equal(readVideos()[VIDEO].visibility, 'private');
      await sendCommand(port, 'SET_VISIBILITY', {
        ...TARGET,
        selection: [VIDEO],
        visibility: 'unlisted',
      });
    });
    await withAgent(project, async (call) => {
      let { data: { videos: [{ code, link }] } } = await call('cit_video_code', {
        paths: [VIDEO],
      });
      assert.match(code, /<iframe\s+src="https:\/\/video\.example\.com\/embed\/first"/);
      assert.equal(link, 'https://video.example.com/watch/first');
    });
    await project.withDashboard(async (port) => {
      await sendCommand(port, 'REMOVE_SUBTITLES', {
        ...TARGET,
        imgPath: VIDEO,
        language: 'en',
      });
      await sendCommand(port, 'REMOVE', {
        ...TARGET,
        selection: [VIDEO],
      });
    });
    assert.deepEqual(readLog(), [
      ['subtitles', 'first', 'en'],
      ['visibility', 'first', 'private'],
      ['cover', 'first', true],
      ['visibility', 'first', 'unlisted'],
      ['no subtitles', 'first/en'],
      ['removed', 'first'],
    ]);
  });

  testBunnyVideos(TMP_DIR, 'videos move to a module and back, also with IDs that look the same', async ({ project, bunny }) => {
    let { write, readVideos, getStored } = createTools(project);
    let { video: bunnyConfig } = JSON.parse(fs.readFileSync(path.join(project.folder, 'cit-config.json'), 'utf8'));
    let widgetPath = path.join(project.folder, 'widgets/first.json');
    let move = async () => project.withDashboard(async (port) => {
      let { data: report } = await sendCommand(port, 'CHECK', TARGET);
      assert.deepEqual([report.missingOnCdn, report.notMoved], [[], [VIDEO]]);
      let oldId = readVideos()[VIDEO].cdnId;
      await sendCommand(port, 'MOVE_VIDEOS', {
        ...TARGET,
        selection: [VIDEO],
      });
      await waitUntil(() => readVideos()[VIDEO].cdnId !== oldId && Boolean(readVideos()[VIDEO].fileUrl));
      assert.equal((await sendCommand(port, 'UPDATE_WIDGETS', TARGET)).data.widgets, 1);
    });
    project.changeConfig((config) => ({
      ...config,
      imsDataFolder: './widgets/',
    }));
    write('a.mp4', 'content');
    await project.withDashboard(async () => {
      await waitUntil(() => Boolean(readVideos()[VIDEO]?.duration));
    });
    let guid = readVideos()[VIDEO].cdnId;
    assert.equal(readVideos()[VIDEO].service, undefined);
    fs.mkdirSync(path.dirname(widgetPath), {
      recursive: true,
    });
    fs.writeFileSync(widgetPath, JSON.stringify({
      imsType: 'video',
      hlsSrc: `${bunny.url}/${guid}/playlist.m3u8`,
    }));

    setModule(project, STORAGE);
    await move();
    let moved = readVideos()[VIDEO];
    assert.equal(moved.service, 'My storage');
    assert.deepEqual(moved.oldVersions.map(({ cdnId, service }) => [cdnId, service]), [[guid, undefined]]);
    let widget = JSON.parse(fs.readFileSync(widgetPath, 'utf8'));
    assert.deepEqual([widget.hlsSrc, widget.sources[0].src], ['', moved.fileUrl]);

    project.changeConfig((config) => ({
      ...config,
      video: bunnyConfig,
    }));
    await move();
    let returned = readVideos()[VIDEO];
    assert.deepEqual([returned.cdnId, returned.service], [guid, undefined]);
    assert.deepEqual(returned.oldVersions.map(({ cdnId, service }) => [cdnId, service]), [[moved.cdnId, 'My storage']]);
    assert.ok(JSON.parse(fs.readFileSync(widgetPath, 'utf8')).hlsSrc.includes(guid));

    // The connected service gets no request about the video of the other one
    await project.withDashboard(async (port) => {
      await sendCommand(port, 'REMOVE', {
        ...TARGET,
        selection: [VIDEO],
      });
    });
    assert.deepEqual([bunny.videos.size, getStored()], [0, [`${moved.cdnId}.mp4`]]);
    assert.ok(!bunny.requests.some((request) => request.includes(moved.cdnId)));
  });

  testProject(TMP_DIR, 'the reason is shown if a module can not be used', async (project) => {
    for (let [code, reason] of /** @type {[string, RegExp][]} */ ([
      ['export default {};', /video module \.\/my-video\.js has no required methods: upload, getInfo, remove/],
      [STORAGE.replace('My storage', 'YouTube'), /name of a built-in service: YouTube/],
      [STORAGE.replace("name: 'My storage',", ''), /has no "name"/],
      [STORAGE.replace('async remove(', 'async setSubtitles() {}, async remove('), /needs both "setSubtitles" and "removeSubtitles"/],
    ])) {
      setModule(project, code);
      let { code: exitCode, output } = await project.runCit('check', '--offline');
      assert.match(output, reason);
      assert.notEqual(exitCode, 0);
    }
  });
});
