import { getVideoPoster } from './getVideoPoster.js';
import { getVideoTracks, hasStreamSubtitles } from './getVideoTracks.js';
import { getPlayerUrl, getServiceConfig } from './serviceConfig.js';
import { VIDEO_SERVICES } from './videoServices.js';

/** @param {string} text */
let escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/** @param {Record<string, string>} attributes */
let toHtml = (attributes) => Object.entries(attributes).filter(([, value]) => value).map(([name, value]) => `${name}="${escape(value)}"`);

/**
 * @param {VideoDescriptor} video
 * @param {CITConfig} videoCfg
 * @param {CITConfig} cfg
 */
function getVideoTag(video, videoCfg, cfg) {
  let tracks = getVideoTracks(video, videoCfg);
  let attributes = toHtml({
    poster: getVideoPoster(video, videoCfg, cfg),
    // Without it browsers do not load subtitles from another site
    crossorigin: tracks.length ? 'anonymous' : '',
    style: `width: 100%; aspect-ratio: ${video.aspectRatio || '16/9'};`,
  });
  return [
    `<video controls preload="none"`,
    `${attributes.map((attribute) => `  ${attribute}`).join('\n')}>`,
    `  <source ${toHtml({
      src: video.fileUrl,
      type: 'video/mp4',
    }).join(' ')}>`,
    ...tracks.map((track) => `  <track ${toHtml(track).join(' ')}>`),
    '</video>',
  ].join('\n');
}

/**
 * @param {string} imgPath - the file name is the title of a video without a description
 * @param {VideoDescriptor} video
 * @param {CITConfig} videoCfg - config of the videos
 * @param {CITConfig} cfg - config of the collection
 * @returns {string} code for web pages: the usual tag if the service gives the file, otherwise the player of the service.
 * Empty if the config has no settings of the old service of the video
 */
export function getPlayerCode(imgPath, video, videoCfg, cfg) {
  let { cdnId, alt, aspectRatio = '16/9', fileUrl, cover } = video;
  if (fileUrl && !hasStreamSubtitles(video, videoCfg)) {
    return getVideoTag(video, videoCfg, cfg);
  }
  let url = getPlayerUrl(videoCfg, cdnId);
  if (!url) {
    return '';
  }
  if (cover && !VIDEO_SERVICES[getServiceConfig(videoCfg, cdnId).videoService].hasCoverUpload) {
    url += `?poster=${encodeURIComponent(getVideoPoster(video, videoCfg, cfg))}`;
  }
  let name = imgPath.split('/').pop();
  let title = alt || name.slice(0, name.lastIndexOf('.'));
  // Without the referrer YouTube shows an error instead of the video
  return /*html*/ `<iframe
  src="${escape(url)}"
  title="${escape(title)}"
  style="width: 100%; aspect-ratio: ${aspectRatio}; border: none;"
  loading="lazy"
  referrerpolicy="strict-origin-when-cross-origin"
  allow="encrypted-media; picture-in-picture; web-share"
  allowfullscreen></iframe>`;
}

/**
 * @param {VideoDescriptor} video
 * @param {CITConfig} videoCfg
 * @returns {string} why the code has the player of the service instead of the usual tag
 */
export function getPlayerNote(video, videoCfg) {
  let { cdnId, fileUrl, state } = video;
  let { name, hasFiles, noFileText } = VIDEO_SERVICES[getServiceConfig(videoCfg, cdnId).videoService];
  if (fileUrl && hasStreamSubtitles(video, videoCfg)) {
    return `This is the player of ${name}, because the video has subtitles`;
  }
  if (!hasFiles || fileUrl || state === 'failed') {
    return '';
  }
  return `This is the player of ${name}. ${state ? 'After the processing the code has the usual video tag' : noFileText}`;
}

export default getPlayerCode;
