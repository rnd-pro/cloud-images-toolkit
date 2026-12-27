import { parseAiPictureId } from '../../../iso/aiPictureId.js';
import { getCollectionIndex, getVideoId, isVideoId } from '../../../iso/collectionId.js';
import { getItemPreviewUrl, getPreviewUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { videoConfigs } from '../../../node/CFG.js';
import { getLibraryConfig, getVideoService } from '../../library.js';
import { getAiPictureUrl, getLocalUrl } from '../../getLocalUrl.js';
import { WsClient } from '../../WsClient.js';

/** @param {CollectionId} libraryId */
let getFirstPlace = (libraryId) => ({
  folder: getSrcFolder(getLibraryConfig(libraryId)),
  query: '',
  /** @type {string[]} */
  filterTags: [],
  withoutDescription: false,
});

/**
 * The files that the dashboard works with: the images of a collection, or its videos. The other views use the images
 * @param {any} ui - `cit-ui`
 */
export function getLibraryState(ui) {
  /**
   * Opened folders and filters of the other libraries
   * @type {Map<CollectionId, ReturnType<typeof getFirstPlace>>}
   */
  let places = new Map();

  let getPlace = () => {
    let { folder, query, filterTags, withoutDescription } = ui.$;
    return {
      folder,
      query,
      filterTags,
      withoutDescription,
    };
  };

  return {
    ...getFirstPlace(0),
    /** @type {CollectionId} */
    libraryId: 0,
    /** @type {Object<string, CloudImageDescriptor>} Images or videos */
    images: {},
    /** Name of the video service for the texts of the Video tab */
    serviceName: '',
    /** The Video tab has nothing to show without a service in the settings */
    needsVideoService: false,
    /** The collection has an AI service in the settings */
    hasAiService: false,

    /** The tab or the collection is changed */
    openLibrary: (isNewCollection = false) => {
      let { libraryId, 'APP/uiCtx': uiCtx, 'APP/collectionIndex': collectionIndex } = ui.$;
      let videoId = getVideoId(collectionIndex);
      let hasVideos = Object.hasOwn(videoConfigs, videoId);
      let newId = uiCtx === 'video' && hasVideos ? videoId : collectionIndex;
      ui.$.needsVideoService = uiCtx === 'video' && !hasVideos;
      ui.$.hasAiService = Boolean(getLibraryConfig(collectionIndex).aiService);
      if (isNewCollection) {
        places.clear();
      } else if (newId === libraryId) {
        return;
      } else {
        places.set(libraryId, getPlace());
      }
      ui.$.serviceName = getVideoService(newId)?.name || '';
      ui.$.libraryId = newId;
      ui.$.images = {};
      Object.entries(places.get(newId) || getFirstPlace(newId)).forEach(([name, value]) => {
        ui.$[name] = value;
      });
    },

    /** New descriptions and tags are shown at once */
    saveMeta: async (/** @type {Object<string, Partial<CloudImageDescriptor>>} */ update, /** @type {boolean} */ isSilent) => {
      let { images, libraryId } = ui.$;
      ui.$.images = {
        ...images,
        ...Object.fromEntries(Object.entries(update).map(([imgPath, values]) => [imgPath, {
          ...images[imgPath],
          ...values,
        }])),
      };
      try {
        await WsClient.send({
          cmd: 'EDIT',
          data: {
            update,
            collectionIndex: libraryId,
            isSilent,
          },
        });
      } catch {
        ui.$.images = images;
        ui.$.message = '🔴 Not saved: no connection to the CIT server.';
      }
    },

    getVersionPreview: (/** @type {string} */ cdnId, /** @type {number} */ size) => {
      let { libraryId, images, selection } = ui.$;
      let image = images[selection[0]];
      let version = [image, ...image?.oldVersions || []].find((item) => item?.cdnId === cdnId);
      return getItemPreviewUrl(getLibraryConfig(libraryId), version || {
        cdnId,
      }, size * window.devicePixelRatio);
    },

    /** An image of the collection, or a result of the AI tools with the same fields */
    getShownImage: (/** @type {string} */ id) => {
      let { images, aiItems } = ui.$;
      let { width, height } = aiItems[id]?.picture || {};
      return width ? {
        cdnId: id,
        width,
        height,
      } : images[id];
    },

    getPreview: (/** @type {string} */ imgPath, /** @type {number} */ size) => {
      let { libraryId, tasks, localPaths, images, report } = ui.$;
      if (parseAiPictureId(imgPath)) {
        return getAiPictureUrl(libraryId, imgPath);
      }
      let image = images[imgPath];
      if (!image && URL.canParse(imgPath)) {
        // Old versions, and pictures of widgets that are not in the collection
        return imgPath;
      }
      if (isVideoId(libraryId)) {
        if (image?.cover) {
          return getPreviewUrl(getLibraryConfig(getCollectionIndex(libraryId)), image.cover.cdnId, size * window.devicePixelRatio);
        }
        // Without an own cover the service makes one during the processing
        let isAvailable = image?.cdnId && !image.state && !report?.missingOnCdn.includes(imgPath);
        return isAvailable ? getItemPreviewUrl(getLibraryConfig(libraryId), image, size * window.devicePixelRatio) : '';
      }
      let task = tasks.get(imgPath);
      if (task?.type === 'upload' && task.state !== 'done') {
        return getLocalUrl(libraryId, imgPath, {
          time: task.time,
        });
      }
      if (localPaths.has(imgPath)) {
        return getLocalUrl(libraryId, imgPath);
      }
      return image ? ui.$.getVersionPreview(image.cdnId, size) : '';
    },
  };
}

export default getLibraryState;
