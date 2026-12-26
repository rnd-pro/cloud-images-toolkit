import { getHash } from 'jsda-kit/iso/getHash.js';
import { validateConfig } from 'immersive-media-spots/lib/validateConfig.js';
import { createWidgetData, WIDGET_TYPES } from '../../iso/createWidgetData.js';
import { getDataUrl, getWidgetCode } from '../../iso/getWidgetCode.js';
import { getCollection } from '../CFG.js';
import { isInsideFolder } from '../files.js';
import { ImsSync } from '../ImsSync.js';
import { findDashboard, runDashboardCommand } from '../openDashboard.js';
import { createCollectionSchema, createPathsProperty, getImagesByPath } from './collectionInput.js';

const MAX_SELECTION = 500;
const MAX_ERRORS = 20;

/**
 * @param {WsCmdType} cmd
 * @param {any} [data]
 * @returns {Promise<any>}
 */
async function runChange(cmd, data) {
  return runDashboardCommand(await findDashboard(), cmd, data);
}

/**
 * @template {{ errors: string[] }} T
 * @param {T} result
 * @returns {T}
 */
function limitErrors(result) {
  return {
    ...result,
    errors: result.errors.slice(0, MAX_ERRORS),
  };
}

/**
 * The data file comes from git, so its paths are checked before a local file is written or deleted
 * @param {string[]} paths
 * @param {number} [collection]
 * @returns {string[]}
 */
function getLocalSelection(paths, collection) {
  let { imgSrcFolder } = getCollection(collection).cfg;
  return getImagesByPath(paths, collection).map(([imgPath]) => {
    if (!isInsideFolder(imgSrcFolder, imgPath)) {
      throw new Error(`The path is outside of the image folder: ${imgPath}`);
    }
    return imgPath;
  });
}

/** @param {number} [collection] */
function checkDeletionAllowed(collection) {
  let { name, allowAgentDelete } = getCollection(collection).cfg;
  if (!allowAgentDelete) {
    throw new Error(`Deletion by agents is turned off for the collection "${name}". Only the user can turn it on.`);
  }
}

/** @type {Record<string, McpTool>} */
export const CHANGE_TOOLS = {
  cit_edit_images: {
    description: 'Set descriptions and tags of images. A given value replaces the current one, a missing value does not change. The description becomes the "alt" text of the image on web pages. If one path is wrong, nothing is changed.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      images: {
        type: 'array',
        minItems: 1,
        maxItems: 200,
        items: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'Path from cit_find_images.',
            },
            alt: {
              type: 'string',
              description: 'Description of what the picture shows.',
            },
            tags: {
              type: 'array',
              items: {
                type: 'string',
                pattern: '^[^,]*[^,\\s][^,]*$',
              },
              description: 'All tags of the image, without commas. An empty list removes the tags.',
            },
          },
          required: ['path'],
          minProperties: 2,
          additionalProperties: false,
        },
      },
    }, ['images']),
    run: async ({ collection, images }) => {
      getImagesByPath(images.map(({ path }) => path), collection);
      let update = Object.fromEntries(images.map(({ path, alt, tags }) => [path, {
        ...(alt !== undefined && {
          alt: alt.trim(),
        }),
        ...(tags && {
          tags: [...new Set(tags.map((tag) => tag.trim()))],
        }),
      }]));
      await runChange('EDIT', {
        update,
        collectionIndex: collection,
      });
      return {
        changed: Object.keys(update).length,
      };
    },
  },

  cit_sync: {
    description: 'Upload new and changed files from the image folders of all collections to their CDN. To add an image, first put its file into the image folder from cit_collections. An uploaded image is public on the internet. Large uploads take time: if the call times out, call it again, the finished images are not uploaded twice.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    run: async () => {
      /** @type {CollectionSyncResult[]} */
      let results = await runChange('SYNC');
      return {
        collections: results.map(limitErrors),
      };
    },
  },

  cit_download: {
    description: 'Download the original files of images from the CDN to the image folder, for example to edit them. Images that already have a current local file are skipped.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      paths: createPathsProperty(`Up to ${MAX_SELECTION} images.`, MAX_SELECTION),
    }, ['paths']),
    run: async ({ collection, paths }) => limitErrors(await runChange('FETCH', {
      selection: getLocalSelection(paths, collection),
      collectionIndex: collection,
    })),
  },

  cit_save_widget: {
    description: `Create an interactive widget (IMS) from images of the collection and save it. Returns its HTML code.
Types: gallery, spinner (360 degree object view, one image per frame), pano (one panorama image), diff (two images: before and after), model (3D), video, audio, map. The last four use URLs or coordinates in "settings" instead of images.
A widget is never changed: other settings make a new widget with another hash. To change one, read it with cit_widgets and save it with new values.`,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      type: {
        type: 'string',
        enum: WIDGET_TYPES,
      },
      paths: createPathsProperty('Images in the order of the widget.', MAX_SELECTION),
      settings: {
        type: 'object',
        description: 'Values that differ from the defaults, such as {"autoplay": true} or {"captions": ["First", "Second"]}. A wrong name returns the list of the available ones.',
      },
    }, ['type']),
    run: async ({ collection, type, paths = [], settings = {} }) => {
      let { cfg } = getCollection(collection);
      let data = createWidgetData(type, cfg, getImagesByPath(paths, collection).map(([, { cdnId }]) => cdnId));
      let problems = validateConfig(settings, data, `ims-${type}`);
      if (problems.length) {
        throw new Error(`The widget is not saved. ${problems.join('. ')}. Available settings with their defaults: ${JSON.stringify(data)}`);
      }
      if (paths.length && !data.cdnIdList) {
        throw new Error(`The widget is not saved. The type "${type}" does not use images of the collection.`);
      }
      Object.assign(data, settings, {
        imsType: type,
        ...(paths.length && {
          cdnIdList: data.cdnIdList,
        }),
      });
      if (data.cdnIdList && !data.cdnIdList.length && !data.srcList?.length) {
        throw new Error('The widget is not saved. It has no images: add "paths", or "srcList" with URLs in "settings".');
      }

      let hash = await getHash(JSON.stringify(data));
      await runChange('SAVE_IMS', {
        hash,
        srcData: data,
        collectionIndex: collection,
      });
      return {
        hash,
        code: getWidgetCode('ims-viewer', hash, getDataUrl(data), cfg.imsUrlTemplate),
        settings: data,
      };
    },
  },
};

/** They are registered only if the user turned them on at least for one collection
 * @type {Record<string, McpTool>} */
export const DELETE_TOOLS = {
  cit_delete_images: {
    description: 'Delete images with all their versions from the CDN, the local disk and the collection. This can not be undone, and web pages that use these images break. Use it only for images that the user named, after the user confirmed the list.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      paths: createPathsProperty(`Up to ${MAX_SELECTION} images.`, MAX_SELECTION),
    }, ['paths']),
    run: async ({ collection, paths }) => {
      checkDeletionAllowed(collection);
      return limitErrors(await runChange('REMOVE', {
        selection: getLocalSelection(paths, collection),
        collectionIndex: collection,
      }));
    },
  },

  cit_delete_widget: {
    description: 'Delete a saved widget. Its images stay in the collection. Web pages that use this widget break, so check them first.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      hash: {
        type: 'string',
        description: 'Hash from cit_widgets.',
      },
    }, ['hash']),
    run: async ({ collection, hash }) => {
      checkDeletionAllowed(collection);
      if (!Object.hasOwn(ImsSync.getList(collection), hash)) {
        throw new Error(`There is no widget with this hash: ${hash}`);
      }
      await runChange('DELETE_IMS', {
        hash,
        collectionIndex: collection,
      });
      return {
        deleted: hash,
      };
    },
  },
};
