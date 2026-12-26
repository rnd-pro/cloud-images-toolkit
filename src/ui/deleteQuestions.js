/** @typedef {import('./components/cit-question/cit-question.js').Question} Question */

const MAX_NAMES = 3;

/**
 * @param {number} count
 * @param {string} name
 */
export let getCountText = (count, name) => `${count} ${name}${count === 1 ? '' : 's'}`;

/**
 * @param {string[]} names
 * @returns {string} for example `pump, heat and 2 more`
 */
function getNames(names) {
  let more = names.length - MAX_NAMES;
  return `${names.slice(0, MAX_NAMES).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
}

/**
 * @param {string} subject
 * @param {string[]} widgetNames
 * @returns {import('./components/cit-question/cit-question.js').QuestionFact[]}
 */
function getUseFacts(subject, widgetNames) {
  return widgetNames.length ? [
    {
      icon: 'error',
      text: `${subject} used in ${getCountText(widgetNames.length, 'widget')}: ${getNames(widgetNames)}`,
      isWarning: true,
    },
  ] : [];
}

/**
 * @param {Object} options
 * @param {string[]} options.imgPaths
 * @param {number} options.oldVersionCount
 * @param {number} options.usedCount - images that are used in widgets
 * @param {string[]} options.widgetNames
 * @returns {Question}
 */
export function getImagesQuestion({ imgPaths, oldVersionCount, usedCount, widgetNames }) {
  let { length } = imgPaths;
  let isOne = length === 1;
  let versions = oldVersionCount ? ` with ${getCountText(oldVersionCount, 'old version')}` : '';
  return {
    title: 'Delete',
    subject: isOne ? imgPaths[0].split('/').pop() : getCountText(length, 'image'),
    pictures: imgPaths,
    facts: [
      {
        icon: 'delete',
        text: `From the CDN${versions}, from the disk and from the collection`,
      },
      ...getUseFacts(isOne ? 'It is' : `${usedCount} of them ${usedCount === 1 ? 'is' : 'are'}`, widgetNames),
      {
        icon: 'link',
        text: `Pages that use ${isOne ? 'it' : 'them'} will show broken pictures`,
      },
    ],
    actionText: isOne ? 'Delete' : `Delete ${getCountText(length, 'image')}`,
    isDangerous: true,
  };
}

/**
 * @param {Object} options
 * @param {string} options.subject
 * @param {string[]} options.pictures
 * @param {string[]} options.widgetNames
 * @returns {Question}
 */
export function getVersionsQuestion({ subject, pictures, widgetNames }) {
  let isOne = pictures.length === 1;
  return {
    title: 'Delete',
    subject,
    pictures,
    facts: [
      {
        icon: 'delete',
        text: 'From the CDN, the current version stays',
      },
      ...getUseFacts(isOne ? 'It is' : 'They are', widgetNames),
      {
        icon: 'link',
        text: `Pages that still use ${isOne ? 'it' : 'them'} will show a broken picture`,
      },
    ],
    actionText: 'Delete',
    isDangerous: true,
  };
}

/**
 * @param {Object} options
 * @param {string[]} options.names
 * @param {string[]} options.pictures
 * @returns {Question}
 */
export function getWidgetsQuestion({ names, pictures }) {
  let isOne = names.length === 1;
  let subject = isOne ? names[0] : getCountText(names.length, 'widget');
  return {
    title: 'Delete',
    subject,
    pictures,
    facts: [
      {
        icon: 'photo_library',
        text: 'The images stay',
      },
      {
        icon: 'link',
        text: `Pages that use ${isOne ? 'it' : 'them'} will not show ${isOne ? 'it' : 'them'} any more`,
      },
    ],
    actionText: isOne ? 'Delete' : `Delete ${subject}`,
    isDangerous: true,
  };
}

/**
 * @param {Object} options
 * @param {string} options.imgPath
 * @param {string} options.picture
 * @param {boolean} options.isOnCdn - an older version is uploaded
 * @returns {Question}
 */
export function getFileQuestion({ imgPath, picture, isOnCdn }) {
  return {
    title: 'Delete the file',
    subject: imgPath.split('/').pop(),
    pictures: picture ? [
      picture,
    ] : [],
    facts: [
      {
        icon: 'delete',
        text: `From the disk: ${imgPath}`,
      },
      {
        icon: 'error',
        text: isOnCdn ? 'This file is not uploaded. The version on the CDN stays' : 'It is not uploaded, so there is no other copy',
        isWarning: !isOnCdn,
      },
    ],
    actionText: 'Delete',
    isDangerous: true,
  };
}
