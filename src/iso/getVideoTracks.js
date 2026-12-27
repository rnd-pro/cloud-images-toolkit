import { fillTpl } from './fillTpl.js';
import { getLanguageName } from './getLanguageName.js';
import { getServiceConfig } from './serviceConfig.js';

/**
 * @param {Pick<VideoDescriptor, 'cdnId' | 'subtitles'>} video
 * @param {Partial<CITConfig>} videoCfg - config of the videos
 * @returns {{ kind: string, srclang: string, label: string, src: string }[]} subtitles that a page can load from the service
 */
export function getVideoTracks({ cdnId, subtitles = {} }, videoCfg) {
  let { subtitlesUrlTemplate } = getServiceConfig(videoCfg, cdnId);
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

export default getVideoTracks;
