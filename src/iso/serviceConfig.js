import { fillTpl } from './fillTpl.js';
import { findVideoService, VIDEO_SERVICES } from './videoServices.js';

/**
 * A video or one of its versions
 * @typedef {Pick<Partial<CdnImageVersion>, 'cdnId' | 'service'>} VideoRef
 */

/**
 * @param {VideoRef} video
 * @returns {string | undefined} type of a built-in service, or the name of an own module
 */
let getServiceType = ({ cdnId, service }) => service || findVideoService(cdnId);

/**
 * A video is on another service after the change of the service, until it is moved
 * @param {Pick<CITConfig, 'videoService'>} videoCfg - config of the videos
 * @param {VideoRef} video
 * @returns {boolean}
 */
export function isOnOtherService({ videoService }, video) {
  let service = videoService && getServiceType(video);
  return Boolean(service) && service !== videoService;
}

/**
 * @template {Partial<CITConfig>} T
 * @param {T} videoCfg - config of the videos
 * @param {VideoRef} video
 * @returns {T} with the addresses of the service that has this video
 */
export function getServiceConfig(videoCfg, video) {
  if (!isOnOtherService(videoCfg, video)) {
    return videoCfg;
  }
  let videoService = getServiceType(video);
  let { pageUrlTemplate, playerUrlTemplate, previewUrlTemplate, subtitlesUrlTemplate, widgetFields } = videoCfg.otherServices?.[videoService] || {};
  return {
    ...videoCfg,
    videoService,
    pageUrlTemplate,
    playerUrlTemplate,
    previewUrlTemplate,
    subtitlesUrlTemplate,
    widgetFields,
  };
}

/**
 * @param {Partial<CITConfig>} videoCfg
 * @param {VideoRef} [video] - without it the current service is used
 * @returns {import('./videoServices.js').VideoService | undefined} what the service can do
 */
export function getServiceInfo(videoCfg, video) {
  let type = video ? getServiceConfig(videoCfg, video).videoService : videoCfg.videoService;
  if (!type || Object.hasOwn(VIDEO_SERVICES, type)) {
    return VIDEO_SERVICES[/** @type {VideoServiceType} */ (type)];
  }
  return type === videoCfg.videoService ? videoCfg.customVideoService : {
    // Its module is not in the config any more
    name: type,
    apiKeyPath: '',
    hasSignIn: false,
    visibilities: [],
    isPrivateClosed: true,
    hasCoverUpload: false,
    hasFiles: false,
  };
}

/**
 * @param {'pageUrlTemplate' | 'playerUrlTemplate'} field
 * @returns {(videoCfg: Partial<CITConfig>, video: VideoRef) => string} empty if the config has no settings of the old service any more
 */
let createUrlGetter = (field) => (videoCfg, video) => {
  let template = getServiceConfig(videoCfg, video)[field];
  return template ? fillTpl(template, {
    UID: video.cdnId,
  }) : '';
};

let getAnyPageUrl = createUrlGetter('pageUrlTemplate');

/**
 * @param {Partial<CITConfig>} videoCfg
 * @param {VideoRef & { visibility?: VideoVisibility }} video
 * @returns {boolean} true if nobody can watch it
 */
export function isClosed(videoCfg, video) {
  return video.visibility === 'private' && Boolean(getServiceInfo(videoCfg, video)?.isPrivateClosed);
}

/**
 * @param {Partial<CITConfig>} videoCfg
 * @param {VideoRef & { visibility?: VideoVisibility }} video
 * @returns {string} page of the video on the website of its service, empty if there is none
 */
export let getPageUrl = (videoCfg, video) => isClosed(videoCfg, video) ? '' : getAnyPageUrl(videoCfg, video);

export let getPlayerUrl = createUrlGetter('playerUrlTemplate');
