import { getTaskText } from './getActivitySummary.js';

/**
 * @typedef {Object} VideoStatus
 * @property {string} status - text over the cover, empty for a ready video
 * @property {string} statusIcon
 * @property {string} progress - width of the bar
 */

/** @type {Record<ActivityType, string>} */
const FAILED_TEXTS = {
  upload: 'Not uploaded',
  process: 'Not processed',
  delete: 'Not deleted',
  download: 'Not downloaded',
};

/** @param {ActivityTask} task */
let getIcon = ({ type, state }) => state === 'waiting' ? 'schedule' : type === 'upload' ? 'upload' : 'progress_activity';

/**
 * @param {Partial<CloudImageDescriptor>} video
 * @param {ActivityTask} [task] - work that is not finished
 * @returns {VideoStatus}
 */
export function getVideoStatus({ state }, task) {
  let isFailed = task ? task.state === 'failed' : state === 'failed';
  let work = task || (state === 'processing' ? /** @type {ActivityTask} */ ({
    type: 'process',
    state: 'running',
  }) : null);
  if (isFailed) {
    return {
      status: FAILED_TEXTS[task?.type || 'process'],
      statusIcon: 'error',
      progress: '',
    };
  }
  return {
    status: work ? getTaskText(work) : '',
    statusIcon: work ? getIcon(work) : '',
    progress: work?.progress === undefined ? '' : `${work.progress * 100}%`,
  };
}

export default getVideoStatus;
