import { createWidgetData } from './createWidgetData.js';
import { fillTpl } from './fillTpl.js';
import { getVideoPoster } from './getVideoPoster.js';
import { getVideoTracks } from './getVideoTracks.js';

/**
 * @param {Pick<VideoDescriptor, 'cdnId' | 'cover' | 'posterUrl' | 'subtitles'>} video
 * @param {Pick<CITConfig, 'widgetFields' | 'previewUrlTemplate' | 'subtitlesUrlTemplate' | 'variants'>} videoCfg - config of the videos
 * @param {import('./getVideoPoster.js').ImageConfig} cfg - config of the collection
 * @returns {WidgetData}
 */
export function createVideoWidget(video, videoCfg, cfg) {
  return {
    ...createWidgetData('video', cfg, []),
    ...Object.fromEntries(Object.entries(videoCfg.widgetFields).map(([field, template]) => [field, fillTpl(template, {
      UID: video.cdnId,
    })])),
    tracks: getVideoTracks(video, videoCfg),
    coverUrl: getVideoPoster(video, videoCfg, cfg),
  };
}

export default createVideoWidget;
