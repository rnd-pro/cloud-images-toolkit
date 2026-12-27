import { getCollectionIndex } from '../iso/collectionId.js';
import { getMovedWidgets, withMovedSpots } from '../iso/movedVideos.js';
import { createStoryFiles, STORY_FILE } from '../iso/storyFiles.js';
import { getCollection } from './CFG.js';
import { ImsSync } from './ImsSync.js';
import { StorySync } from './StorySync.js';
import { getVideos } from './videoActions.js';

/**
 * Widgets and stories get the current videos instead of the old ones on another service. The names of the files stay, so pages get the change
 * @param {CollectionId} videosId
 * @returns {{ widgets: number, stories: number }} how many are changed
 */
export function updateWidgets(videosId) {
  let collectionIndex = getCollectionIndex(videosId);
  let { cfg } = getCollection(collectionIndex);
  let widgets = ImsSync.getFiles(collectionIndex);
  let changed = getMovedWidgets(widgets, getVideos(videosId), getCollection(videosId).cfg, cfg);
  Object.entries(changed).forEach(([hash, data]) => {
    ImsSync.save(hash, data, collectionIndex);
    widgets[hash] = {
      ...widgets[hash],
      data,
    };
  });

  let stories = Object.entries(StorySync.getFolders(collectionIndex)).map(([id, { files }]) => {
    return /** @type {const} */ ([id, /** @type {Story | undefined} */ (files?.[STORY_FILE])]);
  }).filter(([, story]) => story?.scenes.some(({ widget }) => Object.hasOwn(changed, widget)));
  stories.forEach(([id, story]) => {
    let newStory = {
      ...story,
      scenes: story.scenes.map((scene) => Object.hasOwn(changed, scene.widget) ? {
        ...scene,
        spots: withMovedSpots(scene.spots, changed[scene.widget]),
      } : scene),
    };
    StorySync.save(id, createStoryFiles(newStory, id, {
      imsUrlTemplate: cfg.imsUrlTemplate,
      widgets,
    }), collectionIndex);
  });
  return {
    widgets: Object.keys(changed).length,
    stories: stories.length,
  };
}

export default updateWidgets;
