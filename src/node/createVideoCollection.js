import fs from 'fs';
import path from 'path';
import { findVideoService, VIDEO_SERVICES } from '../iso/videoServices.js';
import { ConfigError } from './ConfigError.js';
import { bunnyStream } from './connectors/bunnyStream.js';
import { youtube } from './connectors/youtube.js';
import { VIDEO_TYPES } from './sendVideoFile.js';

/** @type {Record<VideoServiceType, VideoConnector>} */
const VIDEO_CONNECTORS = {
  youtube,
  bunny: bunnyStream,
};

const VIDEO_DEFAULTS = {
  srcFolder: './cit-videos/',
  syncDataPath: './cit-video-data.json',
};

/**
 * @param {VideoConfig} video
 * @returns {VideoConfig}
 */
export let withVideoDefaults = (video) => ({
  ...VIDEO_DEFAULTS,
  apiKeyPath: VIDEO_SERVICES[video.service]?.apiKeyPath,
  ...video,
});

/**
 * A service does not have the videos of another one, so all of them would look lost
 * @param {VideoConfig} video
 */
function checkVideoIds({ service, syncDataPath }) {
  /** @type {Record<string, CloudImageDescriptor>} */
  let videos;
  try {
    videos = JSON.parse(fs.readFileSync(syncDataPath, 'utf8'));
  } catch {
    // There is no file yet, or its problem is shown with the videos
    return;
  }
  let other = Object.values(videos).map(({ cdnId }) => findVideoService(cdnId)).find((type) => type && type !== service);
  if (other) {
    throw new ConfigError(`${syncDataPath} has videos of ${VIDEO_SERVICES[other].name}, so ${VIDEO_SERVICES[service].name} needs another file`, {
      'video.syncDataPath': `This file has videos of ${VIDEO_SERVICES[other].name}. Choose another name`,
    });
  }
}

/**
 * The videos of a collection work like one more collection with its own folder and data file
 * @param {CITConfig} profile - config of the collection
 * @param {string} name
 * @returns {Collection | null} null if the collection has no videos
 */
export function createVideoCollection({ video }, name) {
  if (!video) {
    return null;
  }
  if (!Object.hasOwn(VIDEO_CONNECTORS, video.service || '')) {
    throw new ConfigError(`Unknown video service: "${video.service || ''}". Supported: ${Object.keys(VIDEO_CONNECTORS).join(', ')}`, {
      'video.service': 'Choose a service',
    });
  }
  let config = withVideoDefaults(video);
  checkVideoIds(config);
  let { srcFolder, syncDataPath, apiKeyPath, apiKeyEnv } = config;
  let videoConnector = VIDEO_CONNECTORS[video.service];
  /** @type {CITConfig} */
  let cfg = {
    name: `${name}, videos`,
    imgSrcFolder: srcFolder,
    imgTypes: Object.keys(VIDEO_TYPES),
    syncDataPath,
    apiKeyPath,
    apiKeyEnv,
    // The connector reads it later, because CIT works with images without it
    apiKey: '',
    imsDataPath: '',
    variants: [
      'cover',
    ],
    video,
    videoService: video.service,
  };
  videoConnector.applyDefaults(cfg);
  return {
    cfg,
    connector: /** @type {any} */ (videoConnector),
    videoConnector,
  };
}

/**
 * The same files must not be uploaded for two collections
 * @param {CITConfig[]} profiles
 * @param {number} index
 */
export function checkVideoPaths(profiles, index) {
  let { video } = profiles[index];
  if (!video) {
    return;
  }
  /** @type {('srcFolder' | 'syncDataPath')[]} */
  let fields = [
    'srcFolder',
    'syncDataPath',
  ];
  let getPath = (/** @type {CITConfig} */ profile, /** @type {'srcFolder' | 'syncDataPath'} */ field) => {
    return path.resolve(withVideoDefaults(profile.video)[field]);
  };
  let used = fields.find((field) => profiles.some((profile, i) => i !== index && profile.video && getPath(profile, field) === getPath(profiles[index], field)));
  if (used) {
    throw new ConfigError(`Two collections have the same "${used}" for videos`, {
      [`video.${used}`]: 'Another collection uses it for its videos',
    });
  }
}

export default createVideoCollection;
