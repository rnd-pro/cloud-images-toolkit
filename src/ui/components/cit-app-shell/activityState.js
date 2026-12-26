import { configs } from '../../../node/CFG.js';

/**
 * @typedef {Object} CollectionActivity
 * @property {Map<string, ActivityTask>} tasks - by the path of the image
 * @property {number} pausedUntil - time when the CDN takes requests again
 */

/**
 * Uploads, downloads and deletions of all collections
 * @param {any} ui - `cit-ui`
 */
export function getActivityState(ui) {
  /** @type {CollectionActivity[]} */
  let activities = configs.map(() => ({
    tasks: new Map(),
    pausedUntil: 0,
  }));

  return {
    activities,
    /** The active collection */
    tasks: activities[0].tasks,

    onActivityOpen: () => {
      ui.ref.activity.open();
    },

    resetActivities: () => {
      activities.forEach((activity) => {
        activity.tasks.clear();
        activity.pausedUntil = 0;
      });
    },

    updateActivity: (/** @type {ActivityUpdate & { collectionIndex: number }} */ { collectionIndex, tasks, removed, pause }) => {
      let activity = activities[collectionIndex];
      removed.forEach((imgPath) => activity.tasks.delete(imgPath));
      tasks.forEach((task) => activity.tasks.set(task.imgPath, task));
      activity.pausedUntil = pause && Date.now() + pause;
    },
  };
}

export default getActivityState;
