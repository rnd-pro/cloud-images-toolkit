import { fillTpl } from './fillTpl.js';
import { getLanguageName } from './getLanguageName.js';
import { getServiceConfig } from './serviceConfig.js';

/**
 * @param {Pick<VideoDescriptor, 'cdnId' | 'service' | 'subtitles'>} video
 * @param {Partial<CITConfig>} videoCfg - config of the videos
 * @returns {{ kind: string, srclang: string, label: string, src: string }[]} subtitles that a page can load from the service
 */
export function getVideoTracks({ cdnId, service, subtitles = {} }, videoCfg) {
  let { subtitlesUrlTemplate } = getServiceConfig(videoCfg, {
    cdnId,
    service,
  });
  let languages = subtitlesUrlTemplate ? Object.keys(subtitles).filter((language) => subtitles[language].isAvailable) : [];
  return languages.map((language) => ({
    kind: 'subtitles',
    srclang: language,
    label: getLanguageName(language),
    src: fillTpl(subtitlesUrlTemplate, {
      UID: cdnId,
      LANGUAGE: language,
    }),
  }));
}

/**
 * @param {Pick<VideoDescriptor, 'cdnId' | 'service' | 'subtitles'>} video
 * @param {Partial<CITConfig>} videoCfg
 * @returns {boolean} true if the subtitles are only in the stream and in the player of the service
 */
export function hasStreamSubtitles({ cdnId, service, subtitles = {} }, videoCfg) {
  let { subtitlesUrlTemplate, widgetFields } = getServiceConfig(videoCfg, {
    cdnId,
    service,
  });
  return !subtitlesUrlTemplate && Boolean(widgetFields?.hlsSrc) && Object.values(subtitles).some(({ isAvailable }) => isAvailable);
}

export default getVideoTracks;
