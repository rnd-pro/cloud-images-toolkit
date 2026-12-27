import { createWidgetData } from './createWidgetData.js';
import { fillTpl } from './fillTpl.js';
import { getVideoPoster } from './getVideoPoster.js';
import { getVideoTracks } from './getVideoTracks.js';
import { getServiceConfig } from './serviceConfig.js';

/**
 * @param {Pick<VideoDescriptor, 'cdnId' | 'cover' | 'posterUrl' | 'subtitles'>} video
 * @param {Partial<CITConfig>} videoCfg - config of the videos
 * @param {import('./getVideoPoster.js').ImageConfig} cfg - config of the collection
 * @returns {WidgetData}
 */
export function createVideoWidget(video, videoCfg, cfg) {
  let { widgetFields = {} } = getServiceConfig(videoCfg, video.cdnId);
  return {
    ...createWidgetData('video', cfg, []),
    ...Object.fromEntries(Object.entries(widgetFields).map(([field, template]) => [field, fillTpl(template, {
      UID: video.cdnId,
    })])),
    tracks: getVideoTracks(video, videoCfg),
    coverUrl: getVideoPoster(video, videoCfg, cfg),
  };
}

export default createVideoWidget;
