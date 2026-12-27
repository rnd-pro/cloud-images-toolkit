import { getCountText } from '../iso/getCountText.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { findVideoService, VIDEO_SERVICES } from '../iso/videoServices.js';

/**
 * Videos that are still on another service
 * @typedef {Object} MovePlan
 * @property {string[]} paths - all of them
 * @property {string[]} movable
 * @property {string[]} moving - their upload is planned or running
 * @property {number} withoutFile
 * @property {number} withOldFile - the file is older than the video
 * @property {string} from - names of the services
 */

/**
 * @param {Partial<CITConfig>} videoCfg
 * @param {string} cdnId
 * @returns {string} name of the service if it is not the current one
 */
export let getOtherServiceName = (videoCfg, cdnId) => isOnOtherService(videoCfg, cdnId) ? VIDEO_SERVICES[findVideoService(cdnId)].name : '';

/**
 * @param {Partial<CITConfig>} videoCfg
 * @param {string[]} cdnIds
 * @returns {string} for example `YouTube and Bunny Stream`, empty if all videos are on the current service
 */
export let getOtherServiceNames = (videoCfg, cdnIds) => {
  return [...new Set(cdnIds.map((cdnId) => getOtherServiceName(videoCfg, cdnId)))].filter(Boolean).join(' and ');
};

/**
 * @param {ActivityTask} [task]
 * @returns {boolean}
 */
export let isActive = (task) => ['waiting', 'running'].includes(task?.state);

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} videos
 * @param {string[]} paths
 * @param {Partial<CITConfig>} videoCfg
 * @param {Map<string, ActivityTask>} tasks
 * @returns {MovePlan}
 */
export function getMovePlan(videos, paths, videoCfg, tasks) {
  let otherPaths = paths.filter((path) => videos[path] && isOnOtherService(videoCfg, videos[path].cdnId));
  let isMoving = (/** @type {string} */ path) => isActive(tasks.get(path));
  let hasFile = (/** @type {string} */ path) => !['none', 'old'].includes(videos[path].localFile);
  return {
    paths: otherPaths,
    movable: otherPaths.filter((path) => hasFile(path) && !isMoving(path)),
    moving: otherPaths.filter(isMoving),
    withoutFile: otherPaths.filter((path) => videos[path].localFile === 'none').length,
    withOldFile: otherPaths.filter((path) => videos[path].localFile === 'old').length,
    from: getOtherServiceNames(videoCfg, otherPaths.map((path) => videos[path].cdnId)),
  };
}

/**
 * @param {MovePlan} plan
 * @param {boolean} [isOne] - the text is about one video
 */
let getStayTexts = ({ withoutFile, withOldFile }, isOne = false) => {
  let getSubject = (/** @type {number} */ count) => isOne ? 'It has' : `${count} ${count === 1 ? 'has' : 'have'}`;
  return [
    ...withoutFile ? [`${getSubject(withoutFile)} no local file`] : [],
    ...withOldFile ? [`${getSubject(withOldFile)} only an older local file`] : [],
  ];
};

/**
 * @param {MovePlan} plan
 * @param {string} serviceName - the current one
 * @returns {string} for the line above the videos, empty if all videos are moved
 */
export function getMoveText(plan, serviceName) {
  let { paths, movable, moving, from } = plan;
  if (!paths.length) {
    return '';
  }
  let isOne = paths.length === 1;
  let details = [
    ...moving.length ? [`${isOne ? 'It' : moving.length} ${moving.length === 1 ? 'goes' : 'go'} to ${serviceName} now`] : [],
    ...movable.length && movable.length < paths.length ? [`${movable.length} can be moved`] : [],
    ...getStayTexts(plan, isOne),
  ].join(', ');
  return `${getCountText(paths.length, 'video')} ${isOne ? 'is' : 'are'} still on ${from}.${details && ` ${details}.`}`;
}

/**
 * @param {MovePlan} plan - of the selected videos
 * @param {number} count - of the selected videos
 * @returns {string} for the right panel
 */
export function getSelectionMoveText(plan, count) {
  let { paths, moving, from } = plan;
  if (!paths.length || moving.length === paths.length) {
    return '';
  }
  let subject = paths.length < count ? `${paths.length} of them ${paths.length === 1 ? 'is' : 'are'} on` : 'On';
  let reason = getStayTexts(plan, count === 1).join(', ');
  return `${subject} ${from}, not moved yet.${reason && ` ${reason}.`}`;
}

/**
 * @param {Object} options
 * @param {MovePlan} options.plan
 * @param {Readonly<Object<string, CloudImageDescriptor>>} options.videos
 * @param {import('../iso/videoServices.js').VideoService} options.service - the current one
 * @returns {import('./components/cit-question/cit-question.js').Question}
 */
export function getMoveQuestion({ plan, videos, service }) {
  let { movable, from } = plan;
  let isOne = movable.length === 1;
  let changedCount = movable.filter((path) => videos[path].localFile === 'changed').length;
  let privateCount = movable.filter((path) => videos[path].visibility === 'private').length;
  let stayTexts = getStayTexts(plan);
  return {
    title: `Move to ${service.name}`,
    subject: isOne ? movable[0].split('/').pop() : getCountText(movable.length, 'video'),
    pictures: movable,
    facts: [
      {
        icon: 'upload',
        text: `The ${isOne ? 'file is' : 'files are'} uploaded from this computer. Descriptions, tags, covers and subtitles stay`,
      },
      ...changedCount ? [
        {
          icon: 'error',
          text: isOne ? 'The file is changed, the new video has these changes' : `${getCountText(changedCount, 'file')} ${changedCount === 1 ? 'is' : 'are'} changed, the new videos have these changes`,
          isWarning: true,
        },
      ] : [],
      ...privateCount && !service.visibilities.includes('private') ? [
        {
          icon: 'error',
          text: `${isOne ? 'It is private' : `${privateCount} of them ${privateCount === 1 ? 'is' : 'are'} private`}. On ${service.name} everybody with the address can watch ${isOne || privateCount === 1 ? 'it' : 'them'}`,
          isWarning: true,
        },
      ] : [],
      {
        icon: 'link',
        text: `Nothing is deleted on ${from}. Your pages show the ${isOne ? 'video' : 'videos'} from there until you copy the new code`,
      },
      ...stayTexts.length ? [
        {
          icon: 'movie',
          text: `Not moved: ${stayTexts.join(', ')}`,
        },
      ] : [],
    ],
    actionText: isOne ? 'Move' : `Move ${getCountText(movable.length, 'video')}`,
  };
}

/**
 * @param {Object} options
 * @param {string[]} options.names - of the widgets
 * @param {string[]} options.pictures
 * @param {number} options.storyCount - stories with these widgets
 * @param {boolean} options.loseTimes - hotspots with times go to the cover
 * @param {boolean} options.areFilesOnSite - pages load the files of the widgets
 * @param {string} options.serviceName - the current one
 * @returns {import('./components/cit-question/cit-question.js').Question}
 */
export function getWidgetsQuestion({ names, pictures, storyCount, loseTimes, areFilesOnSite, serviceName }) {
  let isOne = names.length === 1;
  return {
    title: 'Update',
    subject: isOne ? names[0] : getCountText(names.length, 'widget'),
    pictures,
    facts: [
      {
        icon: 'animated_images',
        text: `${isOne ? 'Its file gets the video' : `Their files get the videos`} of ${serviceName}${isOne ? '' : `: ${names.join(', ')}`}`,
      },
      ...storyCount ? [
        {
          icon: 'auto_stories',
          text: `${getCountText(storyCount, 'story')} with ${isOne ? 'it' : 'them'} ${storyCount === 1 ? 'gets' : 'get'} the change too`,
        },
      ] : [],
      ...loseTimes ? [
        {
          icon: 'error',
          text: `Hotspots over ${serviceName} videos are shown only on the cover, so they lose their times and movement`,
          isWarning: true,
        },
      ] : [],
      {
        icon: 'link',
        text: areFilesOnSite ? 'Your pages show the change when your site has the new files' : 'Copy the code of your pages again',
      },
    ],
    actionText: isOne ? 'Update' : `Update ${getCountText(names.length, 'widget')}`,
    cancelText: 'Not now',
  };
}
