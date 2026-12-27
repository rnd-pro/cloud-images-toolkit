import { fillTpl } from './fillTpl.js';
import { findVideoService } from './videoServices.js';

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

/** Page of the video on the website of its service */
export let getPageUrl = createUrlGetter('pageUrlTemplate');

export let getPlayerUrl = createUrlGetter('playerUrlTemplate');
