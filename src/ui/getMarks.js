/** The last one is the most important */
const STATES = [
  'waiting',
  'running',
  'failed',
];

/**
 * @param {Map<string, ActivityTask>} tasks
 * @param {string} folder - with a slash at the end
 * @returns {Map<string, ActivityTask>} unfinished work by the path of the image, and of the folder that has it
 */
export function getMarks(tasks, folder) {
  /** @type {Map<string, ActivityTask>} */
  let marks = new Map();
  tasks.forEach((task) => {
    let { imgPath, state } = task;
    if (state === 'done') {
      return;
    }
    marks.set(imgPath, task);
    let nameEnd = imgPath.startsWith(folder) ? imgPath.indexOf('/', folder.length) : -1;
    let id = imgPath.slice(0, nameEnd + 1);
    if (id && STATES.indexOf(state) > STATES.indexOf(marks.get(id)?.state)) {
      marks.set(id, task);
    }
  });
  return marks;
}

export default getMarks;
