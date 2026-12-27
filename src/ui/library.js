import { isVideoId } from '../iso/collectionId.js';
import { VIDEO_SERVICES } from '../iso/videoServices.js';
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
export let getVideoService = (libraryId) => VIDEO_SERVICES[getLibraryConfig(libraryId).videoService];

/** @param {CollectionId} libraryId */
export let getItemName = (libraryId) => isVideoId(libraryId) ? 'video' : 'image';
