/** @type {Record<ActivityType, { running: string, done: string }>} */
export const ACTIVITY_NAMES = {
  upload: {
    running: 'Uploading',
    done: 'Uploaded',
  },
  download: {
    running: 'Downloading',
    done: 'Downloaded',
  },
  delete: {
    running: 'Deleting',
    done: 'Deleted',
  },
  process: {
    running: 'Processing',
    done: 'Processed',
  },
};

const MIXED_NAMES = {
  running: 'Working',
  done: 'Done',
};

/** @param {ActivityTask[]} tasks */
let getNames = (tasks) => {
  let types = new Set(tasks.map(({ type }) => type));
  return types.size === 1 ? ACTIVITY_NAMES[tasks[0].type] : MIXED_NAMES;
};

/**
 * @param {ActivityTask} task
 * @returns {string} for example `Uploading 62%`
 */
export function getTaskText({ type, state, progress }) {
  let text = ACTIVITY_NAMES[type][state] || 'Waiting';
  return state === 'running' && progress !== undefined ? `${text} ${Math.floor(progress * 100)}%` : text;
}

/** @param {ActivityTask[]} tasks */
export function getActivitySummary(tasks) {
  let {
    waiting = [],
    running = [],
    done = [],
    failed = [],
  } = Object.groupBy(tasks, ({ state }) => state);
  let active = [...running, ...waiting];
  let isActive = active.length > 0;
  let doneSize = running.reduce((sum, { progress = 0 }) => sum + progress, done.length);
  return {
    isActive,
    text: isActive ? getNames(active).running : done.length ? getNames(done).done : '',
    count: isActive ? `${done.length} of ${tasks.length}` : done.length ? String(done.length) : '',
    progress: tasks.length ? doneSize / tasks.length : 0,
    errorText: failed.length ? `${failed.length} ${failed.length === 1 ? 'error' : 'errors'}` : '',
    hasDone: done.length > 0,
    /** The most important ones are at the top */
    sortedTasks: [...failed, ...active, ...done],
  };
}

export default getActivitySummary;
