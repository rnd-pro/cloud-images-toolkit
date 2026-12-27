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
 * @property {boolean} isBusy
 */

/** @typedef {'notUploaded' | 'missingOnCdn' | 'outdated'} ProblemField */

/** @type {Record<ProblemField, { name: string, text: string, fixIcon: string, fixName: string }>} */
const PROBLEMS = {
  notUploaded: {
    name: 'Not uploaded',
    text: 'New or changed on the disk',
    fixIcon: 'upload',
    fixName: 'Upload',
  },
  missingOnCdn: {
    name: 'Missing on the CDN',
    text: 'Pages show a broken picture',
    fixIcon: 'upload',
    fixName: 'Upload again',
  },
  outdated: {
    name: 'Old local file',
    text: 'A newer version is on the CDN',
    fixIcon: 'download',
    fixName: 'Download',
  },
};

/** @type {Record<ActivityType, (keyof CollectionReport)[]>} */
const FIXED_BY = {
  upload: [
    'notUploaded',
    'missingOnCdn',
    'canUploadAgain',
  ],
  download: [
    'outdated',
  ],
  delete: [
    'notUploaded',
    'missingOnCdn',
    'canUploadAgain',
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
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @returns {string}
 */
function getMissingText({ missingOnCdn, canUploadAgain, imagesCount }, images) {
  let imgPaths = missingOnCdn.filter((imgPath) => Object.hasOwn(images, imgPath));
  if (imagesCount > 1 && missingOnCdn.length === imagesCount) {
    return 'No image is available, so check the image URLs in the settings first';
  }
  let count = imgPaths.length - canUploadAgain.length;
  return count ? `${PROBLEMS.missingOnCdn.text}, ${count} without a local file` : PROBLEMS.missingOnCdn.text;
}

/**
 * @param {CollectionReport} report
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {Map<string, ActivityTask>} tasks
 * @returns {ProblemGroup[]} without the empty ones
 */
export function getProblemGroups(report, images, tasks) {
  return /** @type {ProblemField[]} */ (Object.keys(PROBLEMS)).map((id) => {
    let { name, text, fixIcon, fixName } = PROBLEMS[id];
    // An image can be deleted after the check
    let imgPaths = report[id].filter((imgPath) => id === 'notUploaded' || Object.hasOwn(images, imgPath));
    let fixPaths = id === 'missingOnCdn' ? report.canUploadAgain : imgPaths;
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
      fixText: fixPaths.length ? `${fixName} ${fixPaths.length}` : '',
      isBusy: fixPaths.some((imgPath) => ['waiting', 'running'].includes(tasks.get(imgPath)?.state)),
    };
  }).filter(({ count }) => count);
}

/** @param {CollectionReport} report */
export function getProblemsCount(report) {
  return Object.keys(PROBLEMS).reduce((count, id) => count + report[id].length, 0);
}

/**
 * @param {CollectionReport} report
 * @param {number} count
 */
export function getProblemsText({ notChecked }, count) {
  let notCheckedCount = Object.values(notChecked).reduce((sum, number) => sum + number, 0);
  return `${count} problem${count === 1 ? '' : 's'}${notCheckedCount ? `, ${notCheckedCount} not checked` : ''}`;
}
