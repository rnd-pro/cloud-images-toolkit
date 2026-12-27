import { collectionIds } from '../../../node/CFG.js';

/**
 * @typedef {Object} CollectionActivity
 * @property {Map<string, ActivityTask>} tasks - by the path of the image
 * @property {number} pausedUntil - time when the CDN takes requests again
 */

/**
 * Work with the images and videos of all collections
 * @param {any} ui - `cit-ui`
 */
export function getActivityState(ui) {
  /** @type {Map<CollectionId, CollectionActivity>} */
  let activities = new Map(collectionIds.map((id) => [id, {
    tasks: new Map(),
    pausedUntil: 0,
  }]));

  return {
    activities,
    /** The current library */
    tasks: activities.get(0).tasks,

    onActivityOpen: () => {
      ui.ref.activity.open();
    },

    resetActivities: () => {
      activities.forEach((activity) => {
        activity.tasks.clear();
        activity.pausedUntil = 0;
      });
    },

    updateActivity: (/** @type {ActivityUpdate & { collectionIndex: CollectionId }} */ { collectionIndex, tasks, removed, pause }) => {
      let activity = activities.get(collectionIndex);
      removed.forEach((imgPath) => activity.tasks.delete(imgPath));
      tasks.forEach((task) => activity.tasks.set(task.imgPath, task));
      activity.pausedUntil = pause && Date.now() + pause;
    },
  };
}

export default getActivityState;
