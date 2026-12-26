import fs from 'fs';
import { countTags } from '../../iso/countTags.js';
import { findImages } from '../../iso/findImages.js';
import { getImgCode } from '../../iso/getImgCode.js';
import { getSrcFolder } from '../../iso/getSrcFolder.js';
import { getDataUrl, getWidgetCode } from '../../iso/getWidgetCode.js';
import { STORY_FILE } from '../../iso/storyFiles.js';
import { getFilesAndFolders } from '../../ui/getFilesAndFolders.js';
import { configs, getCollection } from '../CFG.js';
import { checkCollection } from '../checkCollection.js';
import { FolderSync } from '../FolderSync.js';
import { ImsSync } from '../ImsSync.js';
import { findDashboard } from '../openDashboard.js';
import { getErrorMessage } from '../request.js';
import { StorySync } from '../StorySync.js';
import { createCollectionSchema, createPathsProperty, getFolderPath, getImagesByPath } from './collectionInput.js';
import { getPreview } from './getPreview.js';

const DEFAULT_PAGE_SIZE = 50;
const DEFAULT_PREVIEW_WIDTH = 640;
const MAX_REPORT_LIST = 100;

const READ_ONLY = {
  readOnlyHint: true,
  openWorldHint: false,
};

const READ_ONLY_WITH_CDN = {
  readOnlyHint: true,
  openWorldHint: true,
};

const FOLDER_PROPERTY = {
  type: 'string',
  description: 'Folder path from cit_overview. Subfolders are included.',
};

/** @param {CloudImageDescriptor[]} images */
function countWithoutDescription(images) {
  return images.filter(({ alt }) => !alt).length;
}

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

/** @type {Record<string, McpTool>} */
export const READ_TOOLS = {
  cit_collections: {
    description: 'List the image collections of the project with their settings, and what you can change. Call it first.',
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
        };
        try {
          return {
            ...info,
            images: Object.keys(FolderSync.getImages(collection)).length,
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
    description: 'Show the subfolders of a folder and the tags that are used in it. Each folder has the number of its images and how many of them have no description. Use it to learn the structure of a collection, and to reuse existing tags.',
    annotations: READ_ONLY,
    inputSchema: createCollectionSchema({
      folder: {
        ...FOLDER_PROPERTY,
        description: 'Folder path from an earlier answer. Without it the whole collection is shown.',
      },
    }),
    run: async ({ collection, folder }) => {
      let { cfg } = getCollection(collection);
      let images = FolderSync.getImages(collection);
      let folderPath = getFolderPath(cfg, folder);
      let { files, folders } = getFilesAndFolders(Object.keys(images), folderPath);
      let folderImages = findImages(images, {
        folder: folderPath,
      }).map((imgPath) => images[imgPath]);
      return {
        folder: folderPath,
        images: folderImages.length,
        withoutDescription: countWithoutDescription(folderImages),
        imagesWithoutSubfolder: files.length,
        subfolders: folders.map(({ path, content }) => ({
          folder: path,
          images: content.length,
          withoutDescription: countWithoutDescription(content.map((imgPath) => images[imgPath])),
        })),
        tags: Object.fromEntries(countTags(folderImages)),
      };
    },
  },

  cit_find_images: {
    description: 'Find images by words from their path, description or tags, by a tag, or by a folder. All conditions must match. Returns the paths that the other tools need, with descriptions, tags and sizes in pixels. If "nextOffset" is in the answer, there are more images.',
    annotations: READ_ONLY,
    inputSchema: createCollectionSchema({
      query: {
        type: 'string',
        description: 'Words in any order, such as "red car". Parts of words match too.',
      },
      folder: FOLDER_PROPERTY,
      tag: {
        type: 'string',
        description: 'A complete tag, such as "nature".',
      },
      withoutDescription: {
        type: 'boolean',
        description: 'Only images that have no description yet.',
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 200,
        description: `Default: ${DEFAULT_PAGE_SIZE}.`,
      },
      offset: {
        type: 'integer',
        minimum: 0,
      },
    }),
    run: async ({ collection, folder, limit = DEFAULT_PAGE_SIZE, offset = 0, tag, ...filter }) => {
      let { cfg } = getCollection(collection);
      let images = FolderSync.getImages(collection);
      let imgPaths = findImages(images, {
        ...filter,
        tags: tag ? [tag] : [],
        srcFolder: getSrcFolder(cfg),
        folder: getFolderPath(cfg, folder),
      });
      let end = offset + limit;
      return {
        total: imgPaths.length,
        images: imgPaths.slice(offset, end).map((imgPath) => getImageInfo(imgPath, images[imgPath])),
        ...(end < imgPaths.length && {
          nextOffset: end,
        }),
      };
    },
  },

  cit_view_images: {
    description: 'Look at images: returns a preview of each picture with its description, tags and other data. SVG files are returned as text. Use it before you describe an image.',
    annotations: READ_ONLY_WITH_CDN,
    inputSchema: createCollectionSchema({
      paths: createPathsProperty('Up to 10 images.', 10),
      width: {
        type: 'integer',
        minimum: 1,
        maximum: 2048,
        description: `Wanted preview width in pixels, the nearest larger variant is used. Default: ${DEFAULT_PREVIEW_WIDTH}. Use more only for small details or text.`,
      },
    }, ['paths']),
    run: async ({ collection, paths, width = DEFAULT_PREVIEW_WIDTH }) => {
      let { cfg } = getCollection(collection);
      let contents = await Promise.all(getImagesByPath(paths, collection).map(async ([imgPath, image]) => {
        let info = {
          ...getImageInfo(imgPath, image),
          uploadDate: image.uploadDate,
          oldVersions: image.oldVersions?.length || 0,
          hasLocalFile: fs.existsSync(imgPath),
        };
        /** @type {McpContent[]} */
        let preview = [];
        let error;
        try {
          preview.push(await getPreview(cfg, image, width));
        } catch (previewError) {
          error = `No preview: ${getErrorMessage(previewError)}`;
        }
        return [
          /** @type {McpContent} */ ({
            type: 'text',
            text: JSON.stringify({
              ...info,
              error,
            }),
          }),
          ...preview,
        ];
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
    description: 'List the saved interactive widgets (IMS) of a collection, or get one of them with its settings, images, HTML code and the stories that use it.',
    annotations: READ_ONLY,
    inputSchema: createCollectionSchema({
      hash: {
        type: 'string',
        description: 'Hash of one widget from the list.',
      },
    }),
    run: async ({ collection, hash }) => {
      let { cfg } = getCollection(collection);
      let widgets = ImsSync.getList(collection);
      if (hash === undefined) {
        return {
          widgets: Object.entries(widgets).map(([key, { imsType, version, cdnIdList }]) => ({
            hash: key,
            type: imsType,
            version,
            images: cdnIdList?.length || 0,
          })),
        };
      }
      if (!Object.hasOwn(widgets, hash)) {
        throw new Error(`There is no widget with this hash: ${hash}`);
      }
      let data = widgets[hash];
      let imgPaths = new Map(Object.entries(FolderSync.getImages(collection)).map(([imgPath, { cdnId }]) => [cdnId, imgPath]));
      return {
        hash,
        type: data.imsType,
        images: (data.cdnIdList || []).map((cdnId) => imgPaths.get(cdnId) ?? null),
        code: getWidgetCode('ims-viewer', hash, getDataUrl(data), cfg.imsUrlTemplate),
        stories: Object.entries(StorySync.getFolders(collection)).filter(([, { files }]) => {
          return files?.[STORY_FILE].scenes.some((/** @type {StoryScene} */ { widget }) => widget === hash);
        }).map(([id]) => id),
        settings: data,
      };
    },
  },

  cit_check: {
    description: `Find problems of a collection: files that are not uploaded, old local files, a damaged data file, and images that are missing on the CDN. Changes nothing. Lists have up to ${MAX_REPORT_LIST} paths.`,
    annotations: READ_ONLY_WITH_CDN,
    inputSchema: createCollectionSchema({
      checkCdn: {
        type: 'boolean',
        description: 'Also ask the CDN for every image. This sends one request per image, so it takes minutes for thousands of images. Off by default.',
      },
    }),
    run: async ({ collection, checkCdn = false }) => {
      let report = await checkCollection(getCollection(collection), {
        isOffline: !checkCdn,
      });
      return {
        ...report,
        notUploaded: limitList(report.notUploaded),
        outdated: limitList(report.outdated),
        missingOnCdn: checkCdn ? limitList(report.missingOnCdn) : 'not checked',
        canUploadAgain: checkCdn ? limitList(report.canUploadAgain) : 'not checked',
      };
    },
  },
};

export default READ_TOOLS;
