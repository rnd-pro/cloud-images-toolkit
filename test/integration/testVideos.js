import { it } from 'node:test';
import fs from 'fs';
import path from 'path';
import { FakeYouTube } from './FakeYouTube.js';
import { PROJECT_ROOT, TestProject } from './TestProject.js';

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
 * @param {string} folder - in the folder for temporary files, each test file needs its own one
 * @returns {string}
 */
export let getTmpDir = (folder) => path.join(PROJECT_ROOT, 'TMP', folder);

/**
 * A test with a project that has a folder for videos and is connected to a channel
 * @param {string} tmpDir
 * @param {string} name
 * @param {(test: VideoTest) => Promise<void>} run
 */
export function testVideos(tmpDir, name, run) {
  it(name, async () => {
    let project = new TestProject(path.join(tmpDir, name.replaceAll(/\W+/g, '-')));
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

export default testVideos;
