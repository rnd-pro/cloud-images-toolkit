import { isVideoId } from '../iso/collectionId.js';
import { getServiceInfo } from '../iso/serviceConfig.js';
import { CFG, configs, videoConfigs } from '../node/CFG.js';

/**
 * @param {CollectionId} libraryId - the images of a collection, or its videos
 * @returns {CITConfig}
 */
export let getLibraryConfig = (libraryId) => videoConfigs[libraryId] || configs[libraryId] || CFG;

/**
 * @param {CollectionId} libraryId - videos of a collection
 * @returns {import('../iso/videoServices.js').VideoService}
 */
export let getVideoService = (libraryId) => getServiceInfo(getLibraryConfig(libraryId));

/**
 * @param {CollectionId} libraryId - videos of a collection
 * @param {import('../iso/serviceConfig.js').VideoRef} video
 * @returns {import('../iso/videoServices.js').VideoService} the service that has this video, it is another one before the move
 */
export let getServiceOf = (libraryId, video) => getServiceInfo(getLibraryConfig(libraryId), video);

/**
 * @param {CloudImageDescriptor} image
 * @param {string} versionId - empty for the current version
 * @returns {CdnImageVersion}
 */
export let getShownVersion = (image, versionId) => image.oldVersions?.find(({ cdnId }) => cdnId === versionId) || image;

/** @param {CollectionId} libraryId */
export let getItemName = (libraryId) => isVideoId(libraryId) ? 'video' : 'image';
