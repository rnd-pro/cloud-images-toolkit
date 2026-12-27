import { getCollectionIndex } from '../iso/collectionId.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { Activity } from './Activity.js';
import { getCollection } from './CFG.js';
import { FolderSync } from './FolderSync.js';
import { getVersions } from './imageVersions.js';
import { getErrorMessage } from './request.js';

/**
 * @param {CollectionId} collectionIndex
 * @returns {Record<string, VideoDescriptor>} data of the videos, with their files on this computer
 */
export function getVideos(collectionIndex) {
  let localStates = FolderSync.getLocalStates(collectionIndex);
  let videoStates = FolderSync.getVideoStates(collectionIndex);
  let imagePaths = new Map(Object.entries(FolderSync.getImages(getCollectionIndex(collectionIndex))).flatMap(([imgPath, image]) => {
    return getVersions(image).map(({ cdnId }) => [cdnId, imgPath]);
  }));
  return Object.fromEntries(Object.entries(FolderSync.getImages(collectionIndex)).map(([imgPath, { cover, ...video }]) => [imgPath, {
    ...video,
    // Without its image the cover is only on the service
    ...(imagePaths.has(cover?.cdnId) && {
      cover: {
        ...cover,
        imgPath: imagePaths.get(cover.cdnId),
      },
    }),
    subtitles: videoStates.getSubtitles(imgPath),
    localFile: localStates[imgPath],
  }]));
}

/**
 * @param {string[]} selection
 * @param {VideoVisibility} visibility
 * @param {CollectionId} collectionIndex
 * @returns {Promise<SyncResult>}
 */
export async function setVisibility(selection, visibility, collectionIndex) {
  let { cfg, videoConnector } = getCollection(collectionIndex);
  let videos = FolderSync.getImages(collectionIndex);
  let canChange = (/** @type {CloudImageDescriptor} */ video) => video.visibility !== visibility && !isOnOtherService(cfg, video.cdnId);
  let paths = selection.filter((imgPath) => Object.hasOwn(videos, imgPath) && canChange(videos[imgPath]));
  /** @type {string[]} */
  let errors = [];
  for (let imgPath of paths) {
    try {
      await videoConnector.setVisibility(videos[imgPath].cdnId, visibility, cfg, Activity.get(cfg).request);
      FolderSync.edit({
        [imgPath]: {
          visibility,
        },
      }, collectionIndex);
    } catch (error) {
      errors.push(`${imgPath}: ${getErrorMessage(error)}`);
    }
  }
  return {
    done: paths.length - errors.length,
    failed: errors.length,
    errors,
  };
}
