/**
 * @typedef {Object} VideoService
 * @property {string} name
 * @property {string} apiKeyPath
 * @property {RegExp} [idPattern] - of its videos. Videos of an own module have the name of their service in the data
 * @property {boolean} hasSignIn - the user connects a channel, otherwise the key is enough
 * @property {VideoVisibility[]} visibilities - what the user can choose, without them everybody with the address can watch a video
 * @property {boolean} isPrivateClosed - nobody can watch a private video, there is no page and no picture of it
 * @property {boolean} hasCoverUpload
 * @property {boolean} [hasPosterParameter] - its player takes the address of the cover from the page
 * @property {boolean} hasFiles - pages can play the videos without the player of the service
 * @property {string} [noFileText] - why there is no file, or what the user can do
 */

/** @type {Record<VideoServiceType, VideoService>} */
export const VIDEO_SERVICES = {
  youtube: {
    name: 'YouTube',
    apiKeyPath: './CIT_YOUTUBE_KEY',
    idPattern: /^[\w-]{11}$/,
    hasSignIn: true,
    visibilities: [
      'private',
      'unlisted',
      'public',
    ],
    isPrivateClosed: false,
    hasCoverUpload: true,
    hasFiles: false,
  },
  bunny: {
    name: 'Bunny Stream',
    apiKeyPath: './CIT_BUNNY_STREAM_KEY',
    idPattern: /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i,
    hasSignIn: false,
    visibilities: [],
    isPrivateClosed: false,
    hasCoverUpload: true,
    hasFiles: true,
    noFileText: 'For the usual video tag switch on "MP4 Fallback" in the settings of the library on bunny.net. Only videos that are uploaded after that have the file',
  },
  cloudflare: {
    name: 'Cloudflare Stream',
    apiKeyPath: './CIT_CLOUDFLARE_STREAM_KEY',
    idPattern: /^[\da-f]{32}$/i,
    hasSignIn: false,
    visibilities: [
      'private',
      'unlisted',
    ],
    isPrivateClosed: true,
    hasCoverUpload: false,
    hasPosterParameter: true,
    hasFiles: true,
    noFileText: 'Cloudflare has not made an MP4 file for the usual video tag',
  },
};

/**
 * @param {string} cdnId - of a video
 * @returns {VideoServiceType | undefined}
 */
export function findVideoService(cdnId) {
  let types = /** @type {VideoServiceType[]} */ (Object.keys(VIDEO_SERVICES));
  return types.find((type) => VIDEO_SERVICES[type].idPattern.test(cdnId));
}

/** Key file of an own module */
export const CUSTOM_VIDEO_KEY_PATH = './CIT_VIDEO_KEY';

export default VIDEO_SERVICES;
