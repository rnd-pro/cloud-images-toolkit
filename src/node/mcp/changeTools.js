import { getHash } from '../../iso/getHash.js';
import { validateConfig } from 'immersive-media-spots/lib/validateConfig.js';
import { createVideoWidget } from '../../iso/createVideoWidget.js';
import { createWidgetData, WIDGET_TYPES } from '../../iso/createWidgetData.js';
import { getDataUrl, getWidgetCode } from '../../iso/getWidgetCode.js';
import { getCollection } from '../CFG.js';
import { checkCollection } from '../checkCollection.js';
import { FolderSync } from '../FolderSync.js';
import { ImsSync } from '../ImsSync.js';
import { getVideos } from '../videoActions.js';
import { checkDeletionAllowed, limitErrors, runChange } from './changes.js';
import { createCollectionSchema, createPathsProperty, getImagesByPath, getLocalSelection, getVideosId, HAS_VIDEOS } from './collectionInput.js';
import { createTextsSchema, EDIT_ANNOTATIONS, editTexts } from './editTexts.js';
import { getMapProblems } from './getMapProblems.js';

const MAX_SELECTION = 500;

/**
 * @param {string} imgPath
 * @param {number} [collection]
 */
function getVideoWidget(imgPath, collection) {
  let id = getVideosId(collection);
  getImagesByPath([imgPath], id);
  return createVideoWidget(getVideos(id)[imgPath], getCollection(id).cfg, getCollection(collection).cfg);
}

/** @type {Record<string, McpTool>} */
export const CHANGE_TOOLS = {
  cit_edit_images: {
    description: 'Set descriptions and tags of images. A given value replaces the current one, a missing value does not change. The description becomes the "alt" text of the image on web pages. If one path is wrong, nothing is changed.',
    annotations: EDIT_ANNOTATIONS,
    inputSchema: createTextsSchema('image'),
    run: async ({ collection, images }) => editTexts(collection, images),
  },

  cit_sync: {
    description: 'Upload new and changed files from the image folders of all collections to their CDN. To add an image, first put its file into the image folder from cit_collections. An uploaded image is public on the internet. New videos and their subtitle files are uploaded to the video service in the same way, a new video is "unlisted": everybody with the link can watch it. A changed video file is not uploaded, the user decides about it in the dashboard. Large uploads take time: if the call times out, call it again, the finished files are not uploaded twice. To move or rename an image, call this tool before and after you move its file: then the image keeps its description, tags and URL. Without the first call the old path stays in the collection too.',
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

  cit_upload_again: {
    description: 'Upload images again that are missing on the CDN, from their local files. cit_check with "checkCdn" finds them: use the paths from "canUploadAgain". Images that the CDN still has, or that have no unchanged local file, are skipped. Description and tags stay. The answer shows whether an image has a new ID: then pages need its new code. New and changed files of the same collection are uploaded too, as with cit_sync.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      paths: createPathsProperty(`Up to ${MAX_SELECTION} images.`, MAX_SELECTION, 'cit_check'),
    }, ['paths']),
    run: async ({ collection, paths }) => {
      let oldImages = getImagesByPath(getLocalSelection(paths, collection), collection);
      let { missingOnCdn, canUploadAgain, notChecked } = await checkCollection(getCollection(collection), {
        onlyPaths: paths,
      });
      /** @type {CollectionSyncResult | null} */
      let result = canUploadAgain.length ? await runChange('UPLOAD_AGAIN', {
        selection: canUploadAgain,
        collectionIndex: collection,
      }) : null;
      if (result?.error) {
        throw new Error(result.error);
      }
      let images = FolderSync.getImages(collection);
      let isUploaded = (/** @type {string} */ imgPath) => {
        return canUploadAgain.includes(imgPath) && !result.errors.some((error) => error.startsWith(`${imgPath}: `));
      };
      return {
        ...(result && limitErrors(result)),
        uploaded: oldImages.filter(([imgPath]) => isUploaded(imgPath)).map(([imgPath, { cdnId }]) => ({
          path: imgPath,
          hasNewId: images[imgPath]?.cdnId !== cdnId,
        })),
        skipped: {
          withoutSameLocalFile: missingOnCdn.filter((imgPath) => !canUploadAgain.includes(imgPath)),
          onCdnOrNotChecked: paths.filter((/** @type {string} */ imgPath) => !missingOnCdn.includes(imgPath)),
          notChecked,
        },
      };
    },
  },

  cit_save_widget: {
    description: `Create an interactive widget (IMS) from images of the collection and save it. Returns its HTML code.
Types: gallery, spinner (360 degree object view, one image per frame), pano (one panorama image), diff (two images: before and after), model (3D), video, audio, map. The last four use URLs or coordinates in "settings" instead of images. A map has "center": [latitude, longitude], "zoom" and "markers": [{"lat": 50.45, "lng": 30.52, "label": "Office"}].${HAS_VIDEOS ? ' A video of the collection is given by its path in "video", its cover is used too.' : ''}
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
      ...HAS_VIDEOS && {
        video: {
          type: 'string',
          description: 'Only for the type "video": path of a video from cit_find_videos. Visitors can not watch a "private" one.',
        },
      },
      settings: {
        type: 'object',
        description: 'Values that differ from the defaults, such as {"autoplay": true} or {"captions": ["First", "Second"]}. A wrong name returns the list of the available ones.',
      },
    }, ['type']),
    run: async ({ collection, type, paths = [], video, settings = {} }) => {
      let { cfg } = getCollection(collection);
      if (video && type !== 'video') {
        throw new Error(`The widget is not saved. The type "${type}" does not use videos of the collection.`);
      }
      let data = video
        ? getVideoWidget(video, collection)
        : createWidgetData(type, cfg, getImagesByPath(paths, collection).map(([, { cdnId }]) => cdnId));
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
      let mapProblems = type === 'map' ? getMapProblems(data) : [];
      if (mapProblems.length) {
        throw new Error(`The widget is not saved. ${mapProblems.join('. ')}.`);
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
    description: 'Delete a saved widget. Its images stay in the collection. Web pages and stories that use this widget break, so check them first: cit_widgets has the list of its stories.',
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
