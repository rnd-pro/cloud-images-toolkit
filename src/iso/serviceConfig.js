import { fillTpl } from './fillTpl.js';
import { findVideoService, VIDEO_SERVICES } from './videoServices.js';

/**
 * A video is on another service after the change of the service, until it is moved
 * @param {Pick<CITConfig, 'videoService'>} videoCfg - config of the videos
 * @param {string} cdnId
 * @returns {boolean}
 */
export function isOnOtherService({ videoService }, cdnId) {
  let service = videoService && findVideoService(cdnId);
  return Boolean(service) && service !== videoService;
}

/**
 * @template {Partial<CITConfig>} T
 * @param {T} videoCfg - config of the videos
 * @param {string} cdnId
 * @returns {T} with the addresses of the service that has this video
 */
export function getServiceConfig(videoCfg, cdnId) {
  if (!isOnOtherService(videoCfg, cdnId)) {
    return videoCfg;
  }
  let videoService = findVideoService(cdnId);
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
 * @param {'pageUrlTemplate' | 'playerUrlTemplate'} field
 * @returns {(videoCfg: Partial<CITConfig>, cdnId: string) => string} empty if the config has no settings of the old service any more
 */
let createUrlGetter = (field) => (videoCfg, cdnId) => {
  let template = getServiceConfig(videoCfg, cdnId)[field];
  return template ? fillTpl(template, {
    UID: cdnId,
  }) : '';
};

let getAnyPageUrl = createUrlGetter('pageUrlTemplate');

/**
 * @param {Partial<CITConfig>} videoCfg
 * @param {Pick<Partial<VideoDescriptor>, 'cdnId' | 'visibility'>} video
 * @returns {boolean} true if nobody can watch it
 */
export function isClosed(videoCfg, { cdnId, visibility }) {
  return visibility === 'private' && VIDEO_SERVICES[getServiceConfig(videoCfg, cdnId).videoService]?.isPrivateClosed;
}

/**
 * @param {Partial<CITConfig>} videoCfg
 * @param {Pick<Partial<VideoDescriptor>, 'cdnId' | 'visibility'>} video
 * @returns {string} page of the video on the website of its service, empty if there is none
 */
export let getPageUrl = (videoCfg, video) => isClosed(videoCfg, video) ? '' : getAnyPageUrl(videoCfg, video.cdnId);

export let getPlayerUrl = createUrlGetter('playerUrlTemplate');
