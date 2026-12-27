import { isVideoId } from '../../../iso/collectionId.js';
import { collectionIds } from '../../../node/CFG.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getItemName } from '../../library.js';
import { isAllMissing, withoutFixed } from '../../problemGroups.js';
import { WsClient } from '../../WsClient.js';

/**
 * @typedef {Object} CollectionCheck
 * @property {CollectionReport | null} report
 * @property {number} time
 * @property {{ done: number, total: number } | null} progress - of the running check
 */

/** @type {Record<import('../../problemGroups.js').ProblemField, WsCmdType>} */
const FIX_COMMANDS = {
  notUploaded: 'SYNC',
  missingOnCdn: 'UPLOAD_AGAIN',
  changed: 'UPLOAD_CHANGED',
  outdated: 'FETCH',
};

let timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeStyle: 'short',
});

const ALL_MISSING_TEXTS = {
  image: 'No image of the collection is available. If the image URL in the settings is wrong, the images are still on the CDN, and this makes their second copies.',
  video: 'No video of the collection is available. If they belong to another channel, account or library, connect it instead, otherwise this makes their second copies.',
};

/**
 * Check of the images or videos of the collection, its result is shown instead of the grid
 * @param {any} ui - `cit-ui`
 */
export function getProblemsState(ui) {
  /** @type {Map<CollectionId, CollectionCheck>} */
  let checks = new Map(collectionIds.map((id) => [id, {
    report: null,
    time: 0,
    progress: null,
  }]));

  let showCheck = () => {
    let { report, time, progress } = checks.get(ui.$.libraryId);
    ui.$.checkProgress = progress;
    ui.$.checkTime = report ? timeFormat.format(time) : '';
    ui.$.localPaths = new Set(report && [...report.notUploaded, ...report.canUploadAgain]);
    ui.$.report = report;
  };

  let start = async () => {
    let collectionIndex = ui.$.libraryId;
    let check = checks.get(collectionIndex);
    if (check.progress) {
      return;
    }
    check.progress = {
      done: 0,
      total: 0,
    };
    showCheck();
    try {
      check.report = await WsClient.request('CHECK', {
        collectionIndex,
      });
      check.time = Date.now();
    } catch (error) {
      ui.$.message = `🔴 The collection is not checked. ${error.message}`;
    }
    check.progress = null;
    showCheck();
  };

  WsClient.onCheck(({ collectionIndex, done, total }) => {
    let check = checks.get(collectionIndex);
    if (check.progress) {
      check.progress = {
        done,
        total,
      };
      showCheck();
    }
  });

  return {
    isProblemsOpen: false,
    /**
     * The last check of the images or videos, without the problems that are fixed after it
     * @type {CollectionReport | null}
     */
    report: null,
    checkTime: '',
    /** @type {CollectionCheck['progress']} */
    checkProgress: null,
    /** @type {import('../../problemGroups.js').ProblemGroup[]} */
    problemGroups: [],
    /**
     * Images that are not on the CDN, their pictures come from the local folder
     * @type {Set<string>}
     */
    localPaths: new Set(),

    showCheck,

    updateReport: (/** @type {ActivityUpdate & { collectionIndex: CollectionId }} */ { collectionIndex, tasks }) => {
      let check = checks.get(collectionIndex);
      let report = check.report && withoutFixed(check.report, tasks);
      if (report && report !== check.report) {
        check.report = report;
        showCheck();
      }
    },

    onProblemsOpen: async () => {
      if (!await ui.$.canLeaveImage()) {
        return;
      }
      if (!isVideoId(ui.$.libraryId)) {
        ui.$['APP/uiCtx'] = 'images';
      }
      ui.$.isProblemsOpen = true;
      if (!ui.$.report) {
        start();
      }
    },

    onProblemsClose: async () => {
      if (ui.$.isProblemsOpen && await ui.$.canLeaveImage()) {
        ui.$.isProblemsOpen = false;
      }
    },

    onCheck: start,

    onProblemsFix: async (/** @type {import('../../problemGroups.js').ProblemField} */ id) => {
      let { report, problemGroups } = ui.$;
      let { fixPaths } = problemGroups.find((group) => group.id === id);
      let itemName = getItemName(ui.$.libraryId);
      let needsQuestion = id === 'missingOnCdn' && isAllMissing(report);
      let canFix = !needsQuestion || await ui.$.ask({
        title: `Upload ${getCountText(fixPaths.length, itemName)} again?`,
        text: ALL_MISSING_TEXTS[itemName],
        actionText: 'Upload again',
      });
      if (!canFix) {
        return;
      }
      WsClient.request(FIX_COMMANDS[id], {
        collectionIndex: ui.$.libraryId,
        selection: fixPaths,
      }).catch((error) => {
        ui.$.message = `🔴 ${error.message}`;
      });
    },

    onProblemsRemove: (/** @type {import('../../problemGroups.js').ProblemField} */ id) => {
      ui.$.deleteVideos(ui.$.problemGroups.find((group) => group.id === id).removePaths);
    },
  };
}

export default getProblemsState;
