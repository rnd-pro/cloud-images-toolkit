import path from 'path';
import { ConfigError } from './ConfigError.js';
import { youtube } from './connectors/youtube.js';

/** @type {Record<string, VideoConnector>} */
const VIDEO_CONNECTORS = {
  youtube,
};

const VIDEO_TYPES = [
  'mp4',
  'mov',
  'm4v',
  'webm',
  'mkv',
  'avi',
];

/** @type {Omit<VideoConfig, 'service'>} */
export const VIDEO_DEFAULTS = {
  srcFolder: './cit-videos/',
  syncDataPath: './cit-video-data.json',
  apiKeyPath: './CIT_YOUTUBE_KEY',
};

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
  let { srcFolder, syncDataPath, apiKeyPath, apiKeyEnv } = {
    ...VIDEO_DEFAULTS,
    ...video,
  };
  let videoConnector = VIDEO_CONNECTORS[video.service];
  /** @type {CITConfig} */
  let cfg = {
    name: `${name}, videos`,
    imgSrcFolder: srcFolder,
    imgTypes: VIDEO_TYPES,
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
    return path.resolve(profile.video[field] || VIDEO_DEFAULTS[field]);
  };
  let used = fields.find((field) => profiles.some((profile, i) => i !== index && profile.video && getPath(profile, field) === getPath(profiles[index], field)));
  if (used) {
    throw new ConfigError(`Two collections have the same "${used}" for videos`, {
      [`video.${used}`]: 'Another collection uses it for its videos',
    });
  }
}

export default createVideoCollection;
