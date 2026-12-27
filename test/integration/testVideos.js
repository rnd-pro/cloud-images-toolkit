import { it } from 'node:test';
import fs from 'fs';
import path from 'path';
import { VIDEO_SERVICES } from '../../src/iso/videoServices.js';
import { FakeBunnyStream } from './FakeBunnyStream.js';
import { FakeCloudflareStream } from './FakeCloudflareStream.js';
import { FakeYouTube } from './FakeYouTube.js';
import { PROJECT_ROOT, TestProject } from './TestProject.js';

/**
 * @typedef {Object} VideoTest
 * @property {TestProject} project
 * @property {(name: string) => string} getVideoPath
 * @property {() => Record<string, CloudImageDescriptor>} readVideos
 * @property {string} keyPath
 * @property {string} dataPath
 */

/**
 * @param {string} folder - in the folder for temporary files, each test file needs its own one
 * @returns {string}
 */
export let getTmpDir = (folder) => path.join(PROJECT_ROOT, 'TMP', folder);

/**
 * @param {string} tmpDir
 * @param {string} name
 * @param {FakeYouTube | FakeBunnyStream | FakeCloudflareStream} service
 * @param {() => { video: VideoConfig, key: string }} getSettings - called after the start of the service
 * @param {(test: VideoTest) => Promise<void>} run
 */
function testService(tmpDir, name, service, getSettings, run) {
  it(name, async () => {
    let project = new TestProject(path.join(tmpDir, name.replaceAll(/\W+/g, '-')));
    let dataPath = path.join(project.folder, 'cit-video-data.json');
    try {
      await project.create();
      await service.start();
      let { video, key } = getSettings();
      project.changeConfig((config) => ({
        ...config,
        video,
      }));
      fs.mkdirSync(path.join(project.folder, 'cit-videos'));
      let keyPath = path.join(project.folder, VIDEO_SERVICES[video.service].apiKeyPath);
      fs.writeFileSync(keyPath, key);
      await run({
        project,
        keyPath,
        dataPath,
        getVideoPath: (fileName) => path.join(project.folder, 'cit-videos', fileName),
        readVideos: () => fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : {},
      });
    } finally {
      await project.destroy();
      service.stop();
    }
  });
}

/**
 * A test with a project that has a folder for videos and is connected to a channel
 * @param {string} tmpDir
 * @param {string} name
 * @param {(test: VideoTest & { youtube: FakeYouTube }) => Promise<void>} run
 */
export function testVideos(tmpDir, name, run) {
  let youtube = new FakeYouTube();
  testService(tmpDir, name, youtube, () => ({
    video: {
      service: 'youtube',
      apiUrl: youtube.url,
    },
    key: JSON.stringify({
      ...youtube.client,
      refresh_token: youtube.refreshToken,
    }),
  }), (test) => run({
    ...test,
    youtube,
  }));
}

/**
 * The same with a library of Bunny Stream
 * @param {string} tmpDir
 * @param {string} name
 * @param {(test: VideoTest & { bunny: FakeBunnyStream }) => Promise<void>} run
 */
export function testBunnyVideos(tmpDir, name, run) {
  let bunny = new FakeBunnyStream();
  testService(tmpDir, name, bunny, () => ({
    video: bunny.config,
    key: bunny.key,
  }), (test) => run({
    ...test,
    bunny,
  }));
}

/**
 * The same with an account of Cloudflare Stream
 * @param {string} tmpDir
 * @param {string} name
 * @param {(test: VideoTest & { cloudflare: FakeCloudflareStream }) => Promise<void>} run
 */
export function testCloudflareVideos(tmpDir, name, run) {
  let cloudflare = new FakeCloudflareStream();
  testService(tmpDir, name, cloudflare, () => ({
    video: cloudflare.config,
    key: cloudflare.key,
  }), (test) => run({
    ...test,
    cloudflare,
  }));
}

export default testVideos;
