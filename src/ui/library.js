import { isVideoId } from '../iso/collectionId.js';
import { CFG, configs, videoConfigs } from '../node/CFG.js';

/**
 * @param {CollectionId} libraryId - the images of a collection, or its videos
 * @returns {CITConfig}
 */
export let getLibraryConfig = (libraryId) => videoConfigs[libraryId] || configs[libraryId] || CFG;

/** @param {CollectionId} libraryId */
export let getItemName = (libraryId) => isVideoId(libraryId) ? 'video' : 'image';
