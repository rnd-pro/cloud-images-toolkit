/**
 * @typedef {Object} VideoService
 * @property {string} name
 * @property {string} apiKeyPath
 * @property {RegExp} idPattern - of its videos
 * @property {boolean} hasSignIn - the user connects a channel, otherwise the key is enough
 * @property {boolean} hasVisibility - private, unlisted and public videos
 * @property {boolean} hasFiles - pages can play the videos without the player of the service
 */

/** @type {Record<VideoServiceType, VideoService>} */
export const VIDEO_SERVICES = {
  youtube: {
    name: 'YouTube',
    apiKeyPath: './CIT_YOUTUBE_KEY',
    idPattern: /^[\w-]{11}$/,
    hasSignIn: true,
    hasVisibility: true,
    hasFiles: false,
  },
  bunny: {
    name: 'Bunny Stream',
    apiKeyPath: './CIT_BUNNY_STREAM_KEY',
    idPattern: /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i,
    hasSignIn: false,
    hasVisibility: false,
    hasFiles: true,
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

export default VIDEO_SERVICES;
