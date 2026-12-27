import { getUploadChangedText } from './videoFacts.js';

/**
 * @typedef {Object} ProblemGroup
 * @property {ProblemField} id
 * @property {string} name
 * @property {string} text
 * @property {number} count
 * @property {import('./getGridItems.js').GridItem[]} gridItems
 * @property {string[]} fixPaths - images that the button works with
 * @property {string} fixIcon
 * @property {string} fixText - the button is hidden without it
 * @property {string[]} removePaths - lost videos that can not be uploaded again
 * @property {string} removeText - the button is hidden without it
 * @property {boolean} isBusy
 */

/** @typedef {'notUploaded' | 'missingOnCdn' | 'changed' | 'outdated'} ProblemField */

/**
 * @typedef {Object} Problem
 * @property {string} name
 * @property {string} text
 * @property {string} [fixIcon]
 * @property {(count: number) => string} [getFixText]
 */

/** @type {Partial<Record<ProblemField, Problem>>} */
const IMAGE_PROBLEMS = {
  notUploaded: {
    name: 'Not uploaded',
    text: 'New or changed on the disk',
    fixIcon: 'upload',
    getFixText: (count) => `Upload ${count}`,
  },
  missingOnCdn: {
    name: 'Missing on the CDN',
    text: 'Pages show a broken picture',
    fixIcon: 'upload',
    getFixText: (count) => `Upload again ${count}`,
  },
  outdated: {
    name: 'Old local file',
    text: 'A newer version is on the CDN',
    fixIcon: 'download',
    getFixText: (count) => `Download ${count}`,
  },
};

/**
 * @param {CollectionReport} report
 * @returns {Partial<Record<ProblemField, Problem>>}
 */
export let getProblems = ({ service }) => service ? {
  notUploaded: {
    ...IMAGE_PROBLEMS.notUploaded,
    text: 'New on the disk',
  },
  missingOnCdn: {
    ...IMAGE_PROBLEMS.missingOnCdn,
    name: `Not on ${service}`,
    text: 'Pages show an error',
  },
  changed: {
    name: 'Changed file',
    text: `${service} can not replace a video, the old one stays`,
    fixIcon: 'upload',
    getFixText: getUploadChangedText,
  },
  outdated: {
    name: IMAGE_PROBLEMS.outdated.name,
    text: `A newer version is on ${service}`,
  },
} : IMAGE_PROBLEMS;

/** @type {Record<ActivityType, (keyof CollectionReport)[]>} */
const FIXED_BY = {
  upload: [
    'notUploaded',
    'missingOnCdn',
    'canUploadAgain',
    'changed',
  ],
  download: [
    'outdated',
  ],
  delete: [
    'notUploaded',
    'missingOnCdn',
    'canUploadAgain',
    'changed',
    'outdated',
  ],
  process: [],
};

/**
 * @param {CollectionReport} report
 * @param {ActivityTask[]} tasks - work after the check
 * @returns {CollectionReport} the same object if nothing is fixed
 */
export function withoutFixed(report, tasks) {
  /** @type {Partial<Record<keyof CollectionReport, Set<string>>>} */
  let fixed = {};
  tasks.filter(({ state }) => state === 'done').forEach(({ type, imgPath }) => {
    FIXED_BY[type].forEach((field) => {
      fixed[field] ??= new Set();
      fixed[field].add(imgPath);
    });
  });
  let changes = Object.entries(fixed).filter(([field, imgPaths]) => {
    return report[field].some((/** @type {string} */ imgPath) => imgPaths.has(imgPath));
  }).map(([field, imgPaths]) => [
    field,
    report[field].filter((/** @type {string} */ imgPath) => !imgPaths.has(imgPath)),
  ]);
  return changes.length ? {
    ...report,
    ...Object.fromEntries(changes),
  } : report;
}

/**
 * @param {CollectionReport} report
 * @returns {boolean} true if the settings can be the reason
 */
export let isAllMissing = ({ imagesCount, missingOnCdn }) => imagesCount > 1 && missingOnCdn.length === imagesCount;

/**
 * @param {CollectionReport} report
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @returns {string}
 */
function getMissingText(report, images) {
  let { missingOnCdn, canUploadAgain, service } = report;
  if (isAllMissing(report)) {
    return service
      ? 'No video is available, so check the connected channel, account or library first'
      : 'No image is available, so check the image URLs in the settings first';
  }
  let imgPaths = missingOnCdn.filter((imgPath) => Object.hasOwn(images, imgPath));
  let count = imgPaths.length - canUploadAgain.length;
  let { text } = getProblems(report).missingOnCdn;
  return count ? `${text}, ${count} without a local file` : text;
}

/**
 * @param {CollectionReport} report
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {Map<string, ActivityTask>} tasks
 * @returns {ProblemGroup[]} without the empty ones
 */
export function getProblemGroups(report, images, tasks) {
  let problems = getProblems(report);
  return /** @type {ProblemField[]} */ (Object.keys(problems)).map((id) => {
    let { name, text, fixIcon = '', getFixText } = problems[id];
    // An image can be deleted after the check
    let imgPaths = report[id].filter((imgPath) => id === 'notUploaded' || Object.hasOwn(images, imgPath));
    let fixPaths = id === 'missingOnCdn' ? report.canUploadAgain : imgPaths;
    let removePaths = id === 'missingOnCdn' && report.service ? imgPaths.filter((imgPath) => images[imgPath].localFile === 'none') : [];
    return {
      id,
      name,
      text: id === 'missingOnCdn' ? getMissingText(report, images) : text,
      count: imgPaths.length,
      gridItems: imgPaths.map((imgPath) => {
        let isNew = !Object.hasOwn(images, imgPath);
        return {
          id: imgPath,
          name: imgPath.split('/').pop(),
          isFolder: false,
          content: isNew ? [] : [imgPath],
          newPaths: isNew ? [imgPath] : [],
        };
      }),
      fixPaths,
      fixIcon,
      fixText: fixPaths.length && getFixText?.(fixPaths.length) || '',
      removePaths,
      removeText: removePaths.length ? `Remove ${removePaths.length} from the collection` : '',
      isBusy: [...fixPaths, ...removePaths].some((imgPath) => ['waiting', 'running'].includes(tasks.get(imgPath)?.state)),
    };
  }).filter(({ count }) => count);
}

/** @param {CollectionReport} report */
export function getProblemsCount(report) {
  return Object.keys(getProblems(report)).reduce((count, id) => count + report[id].length, 0);
}

/**
 * @param {CollectionReport} report
 * @param {number} count
 */
export function getProblemsText({ notChecked }, count) {
  let notCheckedCount = Object.values(notChecked).reduce((sum, number) => sum + number, 0);
  return `${count} problem${count === 1 ? '' : 's'}${notCheckedCount ? `, ${notCheckedCount} not checked` : ''}`;
}
