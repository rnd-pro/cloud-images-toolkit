import fs from 'fs';
import { isCoverType } from '../../iso/coverTypes.js';
import { getPlayerCode, getPlayerNote } from '../../iso/getPlayerCode.js';
import { isCoverWaiting } from '../../iso/isCoverWaiting.js';
import { getPageUrl, getServiceInfo } from '../../iso/serviceConfig.js';
import { getCollection } from '../CFG.js';
import { compareImages } from '../compareImages.js';
import { getFileHash } from '../files.js';
import { FolderSync } from '../FolderSync.js';
import { getErrorMessage } from '../request.js';
import { getVideos } from '../videoActions.js';
import { runChange } from './changes.js';
import { createCollectionSchema, createPathsProperty, getImagesByPath, getVideosId } from './collectionInput.js';
import { createTextsSchema, EDIT_ANNOTATIONS, editTexts } from './editTexts.js';
import { createFindSchema, findItems } from './findItems.js';
import { getPreview } from './getPreview.js';

const PREVIEW_WIDTH = 640;
const FIND_TOOL = 'cit_find_videos';

/**
 * This process does not watch the folder, so the subtitle files are read before each answer
 * @param {string} id
 */
async function readVideos(id) {
  await FolderSync.getVideoStates(id).readSubtitles();
  return getVideos(id);
}

/**
 * @param {string} path
 * @param {VideoDescriptor} video
 * @param {CITConfig} cfg - config of the videos
 */
let getVideoInfo = (path, { cdnId, service, alt = '', tags = [], duration, visibility, state, subtitles }, cfg) => ({
  path,
  service: getServiceInfo(cfg, {
    cdnId,
    service,
  })?.name,
  alt,
  tags,
  duration,
  visibility,
  state: state || 'ready',
  subtitles: Object.keys(subtitles),
});

/**
 * @param {string} path
 * @param {VideoDescriptor} video
 * @returns {Promise<string>}
 */
async function getLocalFileState(path, video) {
  if (!fs.existsSync(path)) {
    return 'none';
  }
  let { changed, outdated } = compareImages({
    [path]: /** @type {any} */ (video),
  }, new Map([[path, await getFileHash(path)]]));
  return changed.length ? 'changed' : outdated.length ? 'old' : 'current';
}

/** @param {VideoDescriptor} video */
function getCoverInfo(video) {
  let { cover } = video;
  return cover ? {
    image: cover.imgPath,
    time: cover.time,
    isWaiting: isCoverWaiting(/** @type {any} */ (video)),
    error: cover.error,
  } : 'chosen by the video service';
}

/**
 * @param {VideoDescriptor} video
 * @param {number} [collection]
 */
async function getCoverPreview({ cdnId, service, cover, posterUrl, state }, collection) {
  if (cover) {
    return getPreview(getCollection(collection).cfg, /** @type {any} */ (cover), PREVIEW_WIDTH);
  }
  if (state) {
    throw new Error('the video is not processed');
  }
  return getPreview(getCollection(getVideosId(collection)).cfg, /** @type {any} */ ({
    cdnId,
    service,
    posterUrl,
  }), PREVIEW_WIDTH);
}

/**
 * They are registered only if a collection has videos. The visibility, new versions and the deletion of videos belong to the user
 * @type {Record<string, McpTool>}
 */
export const VIDEO_TOOLS = {
  [FIND_TOOL]: {
    description: 'Find videos of a collection by words from their path, description or tags, by a tag, or by a folder. All conditions must match. Returns the paths that the other video tools need, with the duration in seconds, the visibility and the languages of the subtitles. A video whose "service" is not the one of the collection is not moved yet: it can be used, but gets new covers and subtitles only after the user has moved it in the dashboard. If "nextOffset" is in the answer, there are more videos.',
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    inputSchema: createFindSchema('videos'),
    run: async ({ collection, ...filter }) => {
      let id = getVideosId(collection);
      let { paths, ...page } = findItems(id, filter);
      let videos = await readVideos(id);
      return {
        ...page,
        videos: paths.map((path) => getVideoInfo(path, videos[path], getCollection(id).cfg)),
      };
    },
  },

  cit_view_videos: {
    description: `Look at videos: returns the cover picture of each video with its data. Read the subtitle files to learn what a video is about, their paths are in the answer.
"localFile": "none" is normal, a "changed" file is not uploaded. "state" of subtitles: no state - the video service has this file, "waiting" or "changed" - it gets the file later or with cit_sync, "old" - it has newer ones, "none" - there is no local file, "missing" - only an old version of the video has them.`,
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      paths: createPathsProperty('Up to 10 videos.', 10, FIND_TOOL),
    }, ['paths']),
    run: async ({ collection, paths }) => {
      let id = getVideosId(collection);
      getImagesByPath(paths, id);
      let videos = await readVideos(id);
      let contents = await Promise.all(paths.map(async (/** @type {string} */ path) => {
        let video = videos[path];
        /** @type {McpContent[]} */
        let preview = [];
        let previewError;
        try {
          preview.push(await getCoverPreview(video, collection));
        } catch (error) {
          previewError = `No cover picture: ${getErrorMessage(error)}`;
        }
        return [
          /** @type {McpContent} */ ({
            type: 'text',
            text: JSON.stringify({
              ...getVideoInfo(path, video, getCollection(id).cfg),
              error: video.error,
              width: video.width,
              height: video.height,
              uploadDate: video.uploadDate,
              oldVersions: video.oldVersions?.length || 0,
              localFile: await getLocalFileState(path, video),
              cover: getCoverInfo(video),
              subtitles: Object.fromEntries(Object.entries(video.subtitles).map(([language, { sha256, isAvailable, ...info }]) => [language, info])),
              previewError,
            }),
          }),
          ...preview,
        ];
      }));
      return contents.flat();
    },
  },

  cit_video_code: {
    description: 'Get the HTML code of the player for a web page, and the link to the page of the video. For a widget with the cover first, or for a scene of a story, use cit_save_widget. Visitors can watch only "unlisted" and "public" videos that are "ready". Only the user can change the visibility, in the dashboard.',
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      paths: createPathsProperty('Up to 50 videos.', 50, FIND_TOOL),
    }, ['paths']),
    run: async ({ collection, paths }) => {
      let id = getVideosId(collection);
      let { cfg } = getCollection(id);
      let imageCfg = getCollection(collection).cfg;
      getImagesByPath(paths, id);
      let videos = getVideos(id);
      return {
        videos: paths.map((/** @type {string} */ path) => [path, videos[path]]).map(([path, video]) => ({
          path,
          visibility: video.visibility,
          state: video.state || 'ready',
          link: getPageUrl(cfg, video) || undefined,
          code: getPlayerCode(path, video, cfg, imageCfg),
          note: getPlayerNote(video, cfg) || undefined,
        })),
      };
    },
  },

  cit_edit_videos: {
    description: 'Set descriptions and tags of videos. A given value replaces the current one, a missing value does not change. They are saved in the collection, the texts on the website of the video service do not change. If one path is wrong, nothing is changed.',
    annotations: EDIT_ANNOTATIONS,
    inputSchema: createTextsSchema('video'),
    run: async ({ collection, videos }) => editTexts(getVideosId(collection), videos),
  },

  cit_set_cover: {
    description: 'Make an image of the collection the cover of a video, it replaces the current cover. The image has to be a JPG or PNG file. It can be a new file in the image folder: it is uploaded first, together with the other new files there. For a frame of the video, save the frame to the folder "covers" of the image folder with your own tools.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      path: {
        type: 'string',
        description: `Path of the video from ${FIND_TOOL}.`,
      },
      image: {
        type: 'string',
        description: 'Path of the image from cit_find_images, or of a new file in the image folder.',
      },
    }, ['path', 'image']),
    run: async ({ collection, path, image }) => {
      let id = getVideosId(collection);
      getImagesByPath([path], id);
      let coverPath = Object.hasOwn(FolderSync.getImages(collection), image) ? image : FolderSync.findFile(image, collection);
      if (!coverPath) {
        throw new Error(`There is no such image: ${image}. Use a path from cit_find_images, or put the file into the image folder first.`);
      }
      if (!isCoverType(coverPath)) {
        throw new Error('A cover has to be a JPG or PNG file. Save the image in this format to the image folder first.');
      }
      await runChange('SET_COVER', {
        collectionIndex: id,
        imgPath: path,
        coverPath,
      });
      return {
        path,
        cover: getCoverInfo(getVideos(id)[path]),
      };
    },
  },
};

export default VIDEO_TOOLS;
