import { getCountText } from '../iso/getCountText.js';

/** @typedef {import('./components/cit-question/cit-question.js').Question} Question */

/** @typedef {import('../iso/videoServices.js').VideoService} VideoService */

const MAX_NAMES = 3;

/**
 * @param {string[]} names
 * @returns {string} for example `pump, heat and 2 more`
 */
export function getNames(names) {
  let more = names.length - MAX_NAMES;
  return `${names.slice(0, MAX_NAMES).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
}

/**
 * @param {string} subject
 * @param {string[]} userNames
 * @param {'widget' | 'story'} [userType]
 * @returns {import('./components/cit-question/cit-question.js').QuestionFact[]}
 */
function getUseFacts(subject, userNames, userType = 'widget') {
  return userNames.length ? [
    {
      icon: 'error',
      text: `${subject} used in ${getCountText(userNames.length, userType)}: ${getNames(userNames)}`,
      isWarning: true,
    },
  ] : [];
}

/**
 * @param {boolean} isOne
 * @param {number} usedCount
 */
let getUsedSubject = (isOne, usedCount) => isOne ? 'It is' : `${usedCount} of them ${usedCount === 1 ? 'is' : 'are'}`;

/**
 * @param {string[]} videoNames - videos with the deleted images as covers
 * @returns {import('./components/cit-question/cit-question.js').QuestionFact[]}
 */
function getCoverFacts(videoNames) {
  return videoNames.length ? [
    {
      icon: 'error',
      text: `Cover of ${getCountText(videoNames.length, 'video')}: ${getNames(videoNames)}`,
      isWarning: true,
    },
  ] : [];
}

/**
 * @param {string} otherServices - names, empty if there are no such videos
 * @returns {import('./components/cit-question/cit-question.js').QuestionFact[]}
 */
let getStayFacts = (otherServices) => otherServices ? [
  {
    icon: 'movie',
    text: `Videos on ${otherServices} stay there`,
  },
] : [];

/**
 * @param {Object} options
 * @param {string[]} options.imgPaths
 * @param {number} options.oldVersionCount
 * @param {number} options.usedCount - images that are used in widgets
 * @param {string[]} options.widgetNames
 * @param {string[]} options.videoNames
 * @returns {Question}
 */
export function getImagesQuestion({ imgPaths, oldVersionCount, usedCount, widgetNames, videoNames }) {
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
      ...getUseFacts(getUsedSubject(isOne, usedCount), widgetNames),
      ...getCoverFacts(videoNames),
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
 * @param {string[]} options.imgPaths
 * @param {number} options.oldVersionCount
 * @param {number} options.usedCount - videos that are used in widgets
 * @param {string[]} options.widgetNames
 * @param {boolean} options.haveSubtitles
 * @param {boolean} options.isOnService - otherwise all of them are only on another service
 * @param {string} options.otherServices - names, the videos stay there
 * @param {VideoService} options.service
 * @returns {Question}
 */
export function getVideosQuestion({ imgPaths, oldVersionCount, usedCount, widgetNames, haveSubtitles, isOnService, otherServices, service }) {
  let { length } = imgPaths;
  let isOne = length === 1;
  let parts = [
    ...oldVersionCount ? [getCountText(oldVersionCount, 'old version')] : [],
    ...haveSubtitles ? ['subtitles'] : [],
  ].join(' and ');
  return {
    title: 'Delete',
    subject: isOne ? imgPaths[0].split('/').pop() : getCountText(length, 'video'),
    pictures: imgPaths,
    facts: [
      {
        icon: 'delete',
        text: `From ${isOnService ? `${service.name}, from ` : ''}the disk and from the collection${parts && `, with ${parts}`}`,
      },
      {
        icon: 'error',
        text: `${isOnService ? service.name : otherServices} does not give the original ${isOne ? 'file' : 'files'} back${isOnService && service.visibilities.includes('public') ? ', and views and comments are lost' : ''}`,
        isWarning: true,
      },
      ...getStayFacts(otherServices),
      ...isOnService ? [
        ...getUseFacts(getUsedSubject(isOne, usedCount), widgetNames),
        {
          icon: 'link',
          text: `Pages that use ${isOne ? 'it' : 'them'} will show an error`,
        },
      ] : [],
    ],
    actionText: isOne ? 'Delete' : `Delete ${getCountText(length, 'video')}`,
    isDangerous: true,
  };
}

/**
 * The service does not have these videos any more
 * @param {Object} options
 * @param {string[]} options.imgPaths
 * @param {number} options.oldVersionCount
 * @param {boolean} options.haveFiles - on this computer
 * @param {string} options.otherServices - names, old versions stay there
 * @param {VideoService} options.service
 * @param {string} [options.account] - the connected one
 * @returns {Question}
 */
export function getLostVideosQuestion({ imgPaths, oldVersionCount, haveFiles, otherServices, service, account }) {
  let { length } = imgPaths;
  return {
    title: 'Remove from the collection',
    subject: length === 1 ? imgPaths[0].split('/').pop() : getCountText(length, 'video'),
    pictures: imgPaths,
    facts: [
      {
        icon: 'delete',
        text: `Descriptions, tags and links${haveFiles ? ', and the files on the disk' : ''}`,
      },
      ...oldVersionCount ? [
        {
          icon: 'delete',
          text: `${getCountText(oldVersionCount, 'old version')} from ${service.name}`,
        },
      ] : [],
      ...getStayFacts(otherServices),
      {
        icon: 'error',
        text: `${service.hasSignIn ? 'Private videos of another channel' : 'Videos of another account or library'} look lost too${account ? `. Connected now: ${account}` : ''}`,
        isWarning: true,
      },
    ],
    actionText: 'Remove',
    isDangerous: true,
  };
}

/**
 * Old versions on another service are only forgotten
 * @param {Object} options
 * @param {string} options.subject
 * @param {string[]} options.pictures
 * @param {string} options.otherServices - names
 * @returns {Question}
 */
export function getForgetVersionsQuestion({ subject, pictures, otherServices }) {
  return {
    title: 'Remove from the list',
    subject,
    pictures,
    facts: [
      {
        icon: 'movie',
        text: `${pictures.length === 1 ? 'The video stays' : 'The videos stay'} on ${otherServices}, and pages with ${pictures.length === 1 ? 'it' : 'them'} do not change`,
      },
      {
        icon: 'link',
        text: 'CIT does not keep the link any more',
      },
    ],
    actionText: 'Remove',
  };
}

/** @type {Partial<Record<VideoSubtitleInfo['state'], (serviceName: string) => string>>} */
const SUBTITLE_PLACES = {
  waiting: (name) => `From the disk, ${name} does not have them`,
  none: (name) => `From ${name}. There is no file on this computer, so there is no other copy`,
  missing: () => 'From the collection',
};

/**
 * @param {Object} options
 * @param {string} options.name
 * @param {VideoSubtitleInfo['state']} options.state
 * @param {string} options.serviceName
 * @param {string} options.otherService - name of the service if the video is not moved, its subtitles stay there
 * @returns {Question}
 */
export function getSubtitlesQuestion({ name, state, serviceName, otherService }) {
  return {
    title: 'Delete the subtitles',
    subject: name,
    pictures: [],
    facts: [
      {
        icon: 'delete',
        text: otherService
          ? `From the ${state === 'none' ? 'collection' : 'disk'}. The ones on ${otherService} stay there`
          : SUBTITLE_PLACES[state]?.(serviceName) || `From ${serviceName} and from the disk`,
      },
    ],
    actionText: 'Delete',
    isDangerous: true,
  };
}

/**
 * @param {Object} options
 * @param {string} options.subject
 * @param {string[]} options.pictures
 * @param {string[]} options.widgetNames
 * @param {string[]} options.videoNames
 * @param {string} [options.serviceName] - of videos
 * @param {string} [options.otherServices] - names, videos stay there
 * @returns {Question}
 */
export function getVersionsQuestion({ subject, pictures, widgetNames, videoNames, serviceName, otherServices = '' }) {
  let isOne = pictures.length === 1;
  return {
    title: 'Delete',
    subject,
    pictures,
    facts: [
      {
        icon: 'delete',
        text: `From ${serviceName || 'the CDN'}, the current version stays`,
      },
      ...getStayFacts(otherServices),
      ...getUseFacts(isOne ? 'It is' : 'They are', widgetNames),
      ...getCoverFacts(videoNames),
      {
        icon: 'link',
        text: `Pages that still use ${isOne ? 'it' : 'them'} will show ${serviceName ? 'an error' : 'a broken picture'}`,
      },
    ],
    actionText: 'Delete',
    isDangerous: true,
  };
}

/**
 * @param {string[]} names
 * @param {string[]} pictures
 * @param {string} type
 * @param {import('./components/cit-question/cit-question.js').QuestionFact[]} facts
 * @returns {Question}
 */
function getFilesQuestion(names, pictures, type, facts) {
  let isOne = names.length === 1;
  let subject = isOne ? names[0] : getCountText(names.length, type);
  return {
    title: 'Delete',
    subject,
    pictures,
    facts: [
      ...facts,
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
 * @param {string[]} options.names
 * @param {string[]} options.pictures
 * @param {string[]} options.storyNames - stories that use the widgets
 * @returns {Question}
 */
export function getWidgetsQuestion({ names, pictures, storyNames }) {
  return getFilesQuestion(names, pictures, 'widget', [
    {
      icon: 'photo_library',
      text: 'The images stay',
    },
    ...getUseFacts(names.length === 1 ? 'It is' : 'They are', storyNames, 'story'),
  ]);
}

/**
 * @param {Object} options
 * @param {string[]} options.names
 * @param {string[]} options.pictures
 * @returns {Question}
 */
export function getStoriesQuestion({ names, pictures }) {
  return getFilesQuestion(names, pictures, 'story', [
    {
      icon: 'animated_images',
      text: 'The widgets stay',
    },
  ]);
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
        text: isOnCdn ? 'This file is not uploaded. The uploaded version stays' : 'It is not uploaded, so there is no other copy',
        isWarning: !isOnCdn,
      },
    ],
    actionText: 'Delete',
    isDangerous: true,
  };
}
