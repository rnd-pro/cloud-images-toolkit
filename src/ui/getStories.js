import { readStory } from '../iso/storyFiles.js';

/** @typedef {StoryFolder & { story?: Story }} SavedStory */

/**
 * @param {number} collectionIndex
 * @returns {Promise<Record<string, SavedStory>>} by the names of their folders
 */
export async function getStories(collectionIndex) {
  let response = await window.fetch(`./stories/${collectionIndex}.json`);
  /** @type {Record<string, StoryFolder>} */
  let folders = response.ok ? await response.json() : {};
  return Object.fromEntries(Object.entries(folders).map(([id, folder]) => [
    id,
    {
      ...folder,
      story: folder.files && readStory(folder.files),
    },
  ]));
}

export default getStories;
