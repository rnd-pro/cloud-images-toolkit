import { getCollectionIndex, getVideoId, isVideoId } from '../../../iso/collectionId.js';
import { getPreviewUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { videoConfigs } from '../../../node/CFG.js';
import { getLibraryConfig } from '../../library.js';
import { getLocalUrl } from '../../getLocalUrl.js';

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
    /** The Video tab has nothing to show without a service in the settings */
    needsVideoService: false,

    /** The tab or the collection is changed */
    openLibrary: (isNewCollection = false) => {
      let { libraryId, 'APP/uiCtx': uiCtx, 'APP/collectionIndex': collectionIndex } = ui.$;
      let videoId = getVideoId(collectionIndex);
      let hasVideos = Object.hasOwn(videoConfigs, videoId);
      let newId = uiCtx === 'video' && hasVideos ? videoId : collectionIndex;
      ui.$.needsVideoService = uiCtx === 'video' && !hasVideos;
      if (isNewCollection) {
        places.clear();
      } else if (newId === libraryId) {
        return;
      } else {
        places.set(libraryId, getPlace());
      }
      ui.$.libraryId = newId;
      ui.$.images = {};
      Object.entries(places.get(newId) || getFirstPlace(newId)).forEach(([name, value]) => {
        ui.$[name] = value;
      });
    },

    getVersionPreview: (/** @type {string} */ cdnId, /** @type {number} */ size) => {
      return getPreviewUrl(getLibraryConfig(ui.$.libraryId), cdnId, size * window.devicePixelRatio);
    },

    getPreview: (/** @type {string} */ imgPath, /** @type {number} */ size) => {
      let { libraryId, tasks, localPaths, images, report } = ui.$;
      let image = images[imgPath];
      if (isVideoId(libraryId)) {
        if (image?.cover) {
          return getPreviewUrl(getLibraryConfig(getCollectionIndex(libraryId)), image.cover.cdnId, size * window.devicePixelRatio);
        }
        // Without an own cover the service makes one during the processing
        let isAvailable = image?.cdnId && !image.state && !report?.missingOnCdn.includes(imgPath);
        return isAvailable ? ui.$.getVersionPreview(image.cdnId, size) : '';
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
      if (image) {
        return ui.$.getVersionPreview(image.cdnId, size);
      }
      // Widgets can have pictures that are not in the collection
      return URL.canParse(imgPath) ? imgPath : '';
    },
  };
}

export default getLibraryState;
