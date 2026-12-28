import fs from 'fs';
import { getImgCode } from '../../iso/getImgCode.js';
import { WIDGET_TYPES } from '../../iso/createWidgetData.js';
import { getSrcFolder } from '../../iso/getSrcFolder.js';
import { getDataUrl, getWidgetCode } from '../../iso/getWidgetCode.js';
import { STORY_FILE } from '../../iso/storyFiles.js';
import { getImageCount } from '../../iso/widgetImageList.js';
import { getPathsById } from '../../ui/pathsById.js';
import { getWidgetItems } from '../../ui/widgetItems.js';
import { configs, getCollection } from '../CFG.js';
import { checkCollection } from '../checkCollection.js';
import { FolderSync } from '../FolderSync.js';
import { ImsSync } from '../ImsSync.js';
import { findDashboard } from '../openDashboard.js';
import { StorySync } from '../StorySync.js';
import { createCollectionSchema, createPathsProperty, findVideosId, getImagesByPath } from './collectionInput.js';
import { createFindSchema, findItems } from './findItems.js';
import { getOverview, isInCollectionFolder } from './getOverview.js';
import { getEditNames, getPreviewContent, PREVIEW_WIDTH } from './getPreview.js';

const MAX_REPORT_LIST = 100;

const READ_ONLY = {
  readOnlyHint: true,
  openWorldHint: false,
};

const READ_ONLY_WITH_CDN = {
  readOnlyHint: true,
  openWorldHint: true,
};

/**
 * @param {string} imgPath
 * @param {CloudImageDescriptor} image
 */
function getImageInfo(imgPath, { alt = '', tags = [], width, height }) {
  return {
    path: imgPath,
    alt,
    tags,
    width,
    height,
  };
}

/** @param {string[]} imgPaths */
function limitList(imgPaths) {
  return {
    count: imgPaths.length,
    paths: imgPaths.slice(0, MAX_REPORT_LIST),
  };
}

/**
 * @param {CollectionId} collectionId
 * @param {boolean} checkCdn
 */
async function getReport(collectionId, checkCdn) {
  let { changed, notMoved, ...report } = await checkCollection(getCollection(collectionId), {
    isOffline: !checkCdn,
  });
  return {
    ...report,
    notUploaded: limitList(report.notUploaded),
    ...(report.service && {
      changed: limitList(changed),
      notMoved: limitList(notMoved),
    }),
    outdated: limitList(report.outdated),
    missingOnCdn: checkCdn ? limitList(report.missingOnCdn) : 'not checked',
    canUploadAgain: checkCdn ? limitList(report.canUploadAgain) : 'not checked',
  };
}

/**
 * @param {number} collection
 * @returns {object | undefined} videos of a collection
 */
function getVideosInfo(collection) {
  let id = findVideosId(collection);
  if (!id) {
    return undefined;
  }
  let { cfg, videoConnector } = getCollection(id);
  return {
    service: videoConnector.name,
    folder: getSrcFolder(cfg),
    types: cfg.imgTypes,
    count: Object.keys(FolderSync.getImages(id)).length,
  };
}

/** @type {Record<string, McpTool>} */
export const READ_TOOLS = {
  cit_collections: {
    description: 'List the image collections of the project with their settings, and what you can change. "descriptionLanguage" is the language that the user chose for descriptions and tags. Call it first.',
    annotations: READ_ONLY,
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    run: async () => ({
      project: process.cwd(),
      dashboard: (await findDashboard())?.address ?? null,
      collections: configs.map((cfg, collection) => {
        let info = {
          collection,
          name: cfg.name,
          imageFolder: getSrcFolder(cfg),
          imageTypes: cfg.imgTypes,
          variants: cfg.variants,
          canSaveWidgets: !!cfg.imsDataFolder,
          canDelete: !!cfg.allowAgentDelete,
          canMakeImages: !!cfg.ai?.allowAgents,
          descriptionLanguage: cfg.ai?.language,
        };
        try {
          return {
            ...info,
            images: Object.keys(FolderSync.getImages(collection)).length,
            videos: getVideosInfo(collection),
          };
        } catch (error) {
          return {
            ...info,
            error: error.message,
          };
        }
      }),
    }),
  },

  cit_overview: {
    description: 'Show the subfolders of a folder and the tags that are used in it. Each folder has the number of its images and how many of them have no description. "videoFolder" is the same for the videos of the collection. Use it to learn the structure of a collection, and to reuse existing tags.',
    annotations: READ_ONLY,
    inputSchema: createCollectionSchema({
      folder: {
        type: 'string',
        description: 'Folder path from an earlier answer. Without it the whole collection is shown.',
      },
    }),
    run: async ({ collection, folder }) => {
      let videosId = findVideosId(collection);
      if (videosId && folder && isInCollectionFolder(videosId, folder)) {
        return getOverview(videosId, folder);
      }
      return {
        ...getOverview(collection, folder),
        ...(videosId && !folder && {
          videoFolder: getOverview(videosId),
        }),
      };
    },
  },

  cit_find_images: {
    description: 'Find images by words from their path, description or tags, by a tag, or by a folder. All conditions must match. Returns the paths that the other tools need, with descriptions, tags and sizes in pixels. If "nextOffset" is in the answer, there are more images.',
    annotations: READ_ONLY,
    inputSchema: createFindSchema('images'),
    run: async ({ collection, ...filter }) => {
      let { paths, ...page } = findItems(collection, filter);
      let images = FolderSync.getImages(collection);
      return {
        ...page,
        images: paths.map((imgPath) => getImageInfo(imgPath, images[imgPath])),
      };
    },
  },

  cit_view_images: {
    description: 'Look at images: returns a preview of each picture with its description, tags and other data. SVG files are returned as text. Use it before you describe an image. "edits" are changes that the user made in the image editor of the dashboard: they can be adjusted there as long as the file is not replaced.',
    annotations: READ_ONLY_WITH_CDN,
    inputSchema: createCollectionSchema({
      paths: createPathsProperty('Up to 10 images.', 10),
      width: {
        type: 'integer',
        minimum: 1,
        maximum: 2048,
        description: `Wanted preview width in pixels, the nearest larger variant is used. Default: ${PREVIEW_WIDTH}. Use more only for small details or text.`,
      },
    }, ['paths']),
    run: async ({ collection, paths, width = PREVIEW_WIDTH }) => {
      let { cfg } = getCollection(collection);
      let contents = await Promise.all(getImagesByPath(paths, collection).map(async ([imgPath, image]) => {
        let info = {
          ...getImageInfo(imgPath, image),
          uploadDate: image.uploadDate,
          oldVersions: image.oldVersions?.length || 0,
          edits: getEditNames(image.edits),
          hasLocalFile: fs.existsSync(imgPath),
        };
        return getPreviewContent(cfg, image, width, info);
      }));
      return contents.flat();
    },
  },

  cit_embed_code: {
    description: 'Get the HTML code of images for a web page. It has the URLs of all sizes, and the description of the image as the "alt" text. Add your own classes and other attributes when you insert it.',
    annotations: READ_ONLY,
    inputSchema: createCollectionSchema({
      paths: createPathsProperty('Up to 50 images.', 50),
    }, ['paths']),
    run: async ({ collection, paths }) => {
      let { imgUrlTemplate, originalUrlTemplate, variants } = getCollection(collection).cfg;
      return {
        images: getImagesByPath(paths, collection).map(([imgPath, { cdnId, alt, width, height }]) => ({
          path: imgPath,
          width,
          height,
          code: getImgCode(cdnId, imgUrlTemplate, variants, alt, originalUrlTemplate),
        })),
      };
    },
  },

  cit_widgets: {
    description: 'List the saved interactive widgets (IMS) of a collection, the newest first, or get one of them with its settings, images, HTML code and the stories that use it. "name" is the name in the dashboard: it comes from the folder or the file of the images. A damaged widget file has an "error" in the list.',
    annotations: READ_ONLY,
    inputSchema: createCollectionSchema({
      hash: {
        type: 'string',
        description: 'Hash of one widget from the list.',
      },
      query: {
        type: 'string',
        description: 'For the list: words from the name, type, captions or image paths of the widget.',
      },
      type: {
        type: 'string',
        enum: WIDGET_TYPES,
        description: 'For the list: only widgets of this type.',
      },
    }),
    run: async ({ collection, hash, query = '', type }) => {
      let { cfg } = getCollection(collection);
      let widgets = ImsSync.getFiles(collection);
      let videosId = findVideosId(collection);
      let pathsById = getPathsById(FolderSync.getImages(collection), videosId ? FolderSync.getImages(videosId) : {});
      if (hash === undefined) {
        return {
          widgets: getWidgetItems(widgets, {
            pathsById,
            srcFolder: getSrcFolder(cfg),
            query,
            types: type ? [type] : [],
            sortBy: 'date',
            isSortReversed: false,
          }).map(({ id, name }) => {
            let { data, date, error } = widgets[id];
            return {
              hash: id,
              date,
              ...(data ? {
                name,
                type: data.imsType,
                version: data.version,
                images: getImageCount(data),
              } : {
                error,
              }),
            };
          }),
        };
      }
      if (!Object.hasOwn(widgets, hash)) {
        throw new Error(`There is no widget with this hash: ${hash}`);
      }
      if (!widgets[hash].data) {
        throw new Error(`The file of the widget is damaged: ${widgets[hash].error}`);
      }
      let { data } = widgets[hash];
      return {
        hash,
        type: data.imsType,
        images: (data.cdnIdList || []).map((cdnId) => pathsById.get(cdnId) ?? null),
        code: getWidgetCode('ims-viewer', hash, getDataUrl(data), cfg.imsUrlTemplate),
        stories: Object.entries(StorySync.getFolders(collection)).filter(([, { files }]) => {
          return files?.[STORY_FILE].scenes.some((/** @type {StoryScene} */ { widget }) => widget === hash);
        }).map(([id]) => id),
        settings: data,
      };
    },
  },

  cit_check: {
    description: `Find problems of a collection: files that are not uploaded, old local files, a damaged data file, and images that are missing on the CDN. Images in "canUploadAgain" still have their local file, cit_upload_again repairs them. "videos" is the same report for the videos of the collection, "changed" are video files that only the user can upload. Changes nothing. Lists have up to ${MAX_REPORT_LIST} paths.`,
    annotations: READ_ONLY_WITH_CDN,
    inputSchema: createCollectionSchema({
      checkCdn: {
        type: 'boolean',
        description: 'Also ask the CDN for every image. This sends one request per image, so it takes minutes for thousands of images. The video service is asked too. Off by default.',
      },
    }),
    run: async ({ collection, checkCdn = false }) => {
      let videosId = findVideosId(collection);
      return {
        ...await getReport(collection, checkCdn),
        ...(videosId && {
          videos: await getReport(videosId, checkCdn),
        }),
      };
    },
  },
};

export default READ_TOOLS;
