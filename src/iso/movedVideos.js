import { createVideoWidget } from './createVideoWidget.js';
import { isOnOtherService } from './serviceConfig.js';
import { getSpotAxis } from './spotAxis.js';
import { createSpotPlace } from './spotPlace.js';

/** @param {Partial<VideoDescriptor>} video */
let hasWaitingSubtitles = ({ subtitles = {} }) => Object.values(subtitles).some(({ state, error }) => state === 'waiting' && !error);

/**
 * Videos that are ready on the current service, and have an old version on another one
 * @param {Record<string, VideoDescriptor>} videos
 * @param {Partial<CITConfig>} videoCfg
 * @returns {Map<string, string>} paths by the IDs of the old versions
 */
export function getMovedVideos(videos, videoCfg) {
  let isReady = (/** @type {VideoDescriptor} */ video) => {
    return !isOnOtherService(videoCfg, video) && !video.state && Boolean(video.visibility) && !hasWaitingSubtitles(video);
  };
  return new Map(Object.keys(videos).filter((path) => videos[path].oldVersions && isReady(videos[path])).flatMap((path) => {
    return videos[path].oldVersions.filter((version) => isOnOtherService(videoCfg, version)).map(({ cdnId }) => [cdnId, path]);
  }));
}

/**
 * @param {WidgetData | undefined} data
 * @param {Map<string, string>} pathsById
 * @returns {string | undefined} ID of the video that the widget plays, if it is one of these
 */
export function findWidgetVideo(data, pathsById) {
  if (data?.imsType !== 'video') {
    return undefined;
  }
  let { youtubeId, hlsSrc, sources = [] } = data;
  let urls = [hlsSrc, ...sources.map((/** @type {{ src?: string }} */ { src }) => src)].filter(Boolean);
  // The ID is a part of the address, or the name of the file
  let parts = urls.flatMap((url) => url.split(/[?#]/)[0].split('/')).flatMap((part) => [part, part.replace(/\.[^.]+$/, '')]);
  return [youtubeId, ...parts].find((id) => pathsById.has(id));
}

/**
 * The widget plays the current video, its other settings stay
 * @param {WidgetData} data
 * @param {string} oldId
 * @param {WidgetData} newData - a new widget of the video
 * @returns {WidgetData}
 */
export function withMovedVideo(data, oldId, { version, youtubeId, hlsSrc, hlsSubtitles, sources, tracks, coverUrl }) {
  return {
    ...data,
    // Older versions of IMS can not play each service
    ...(data.version && {
      version,
    }),
    youtubeId,
    hlsSrc,
    hlsSubtitles,
    sources,
    tracks,
    // An own cover is on the CDN of the images
    ...(data.coverUrl?.includes(oldId) && {
      coverUrl,
    }),
  };
}

/**
 * The hotspots of a YouTube video are on its cover, the ones of other videos have times
 * @param {StorySpot[]} spots
 * @param {WidgetData} data - the new widget of the scene
 * @returns {StorySpot[]}
 */
export function withMovedSpots(spots, data) {
  let axis = getSpotAxis(data);
  return spots.map((spot) => {
    let { positions, ranges, movement, x, y, ...rest } = spot;
    if (Boolean(axis) === Boolean(positions)) {
      return spot;
    }
    let [firstTime] = Object.keys(positions || {}).map(Number).sort((a, b) => a - b);
    return {
      ...rest,
      ...createSpotPlace(axis, 0, axis ? {
        x,
        y,
      } : positions[firstTime]),
    };
  });
}

/**
 * @param {Record<string, WidgetFile>} widgets
 * @param {Record<string, VideoDescriptor>} videos
 * @param {Partial<CITConfig>} videoCfg
 * @param {CITConfig} cfg - config of the collection
 * @returns {Record<string, WidgetData>} new data of the widgets that still play the old videos
 */
export function getMovedWidgets(widgets, videos, videoCfg, cfg) {
  let pathsById = getMovedVideos(videos, videoCfg);
  return Object.fromEntries(Object.entries(widgets).map(([hash, { data }]) => {
    let oldId = findWidgetVideo(data, pathsById);
    return [hash, oldId && withMovedVideo(data, oldId, createVideoWidget(videos[pathsById.get(oldId)], videoCfg, cfg))];
  }).filter(([, data]) => data));
}
