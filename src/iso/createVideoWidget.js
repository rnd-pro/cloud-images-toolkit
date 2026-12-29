import { createWidgetData } from './createWidgetData.js';
import { fillTpl } from './fillTpl.js';
import { getVideoPoster } from './getVideoPoster.js';
import { getVideoTracks, hasStreamSubtitles } from './getVideoTracks.js';
import { getServiceConfig } from './serviceConfig.js';

/**
 * @param {Pick<VideoDescriptor, 'cdnId' | 'service' | 'cover' | 'posterUrl' | 'fileUrl' | 'subtitles'>} video
 * @param {Partial<CITConfig>} videoCfg - config of the videos
 * @param {import('./getVideoPoster.js').ImageConfig} cfg - config of the collection
 * @returns {WidgetData}
 */
export function createVideoWidget(video, videoCfg, cfg) {
  let { widgetFields = {} } = getServiceConfig(videoCfg, video);
  return {
    ...createWidgetData('video', cfg, []),
    ...Object.fromEntries(Object.entries(widgetFields).map(([field, template]) => [field, fillTpl(template, {
      UID: video.cdnId,
    })])),
    // A service without a stream and a player gives only the file
    ...(!Object.keys(widgetFields).length && video.fileUrl && {
      sources: [
        {
          src: video.fileUrl,
          type: 'video/mp4',
        },
      ],
    }),
    tracks: getVideoTracks(video, videoCfg),
    ...(hasStreamSubtitles(video, videoCfg) && {
      hlsSubtitles: true,
    }),
    coverUrl: getVideoPoster(video, videoCfg, cfg),
  };
}

export default createVideoWidget;
