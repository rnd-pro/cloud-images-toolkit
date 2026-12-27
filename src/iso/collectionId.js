/**
 * The videos of a collection have their own folder, data and activity
 * @param {number} collectionIndex
 * @returns {string}
 */
export let getVideoId = (collectionIndex) => `${collectionIndex}-video`;

/**
 * @param {CollectionId} collectionId
 * @returns {boolean}
 */
export let isVideoId = (collectionId) => String(collectionId).endsWith('-video');

/**
 * @param {CollectionId} collectionId
 * @returns {number} number of the collection in the config
 */
export let getCollectionIndex = (collectionId) => parseInt(String(collectionId));
