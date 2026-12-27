import { parseArgs } from 'util';
import { checkCollection, hasProblems } from '../checkCollection.js';

const MAX_LIST_SIZE = 20;

/**
 * @param {string} title
 * @param {string[]} imgPaths
 */
function printList(title, imgPaths) {
  if (!imgPaths.length) {
    return;
  }
  console.log(`  ${title}: ${imgPaths.length}`);
  imgPaths.slice(0, MAX_LIST_SIZE).forEach((imgPath) => console.log(`    ${imgPath}`));
  if (imgPaths.length > MAX_LIST_SIZE) {
    console.log(`    ...and ${imgPaths.length - MAX_LIST_SIZE} more`);
  }
}

/** @param {CollectionReport} report */
function printMissing({ service, imagesCount, missingOnCdn, canUploadAgain }) {
  printList(`Missing on ${service || 'the CDN'}`, missingOnCdn);
  if (imagesCount > 1 && missingOnCdn.length === imagesCount) {
    console.log(service
      ? '    No video is available, so check the connected channel, account or library first: private videos of another channel are not visible'
      : '    No image is available, so check "imgUrlTemplate" and "variants" in the config first');
  } else if (missingOnCdn.length) {
    console.log(`    With a local file: ${canUploadAgain.length}. To upload them again, press "Upload again" in the problem report of the dashboard`);
  }
}

/** @param {CollectionReport} report */
function printReport(report) {
  console.log(`${hasProblems(report) ? '🔴' : '✅'} [${report.name}]`);
  if (report.error) {
    console.log(`  ${report.error}`);
    return;
  }
  console.log(`  ${report.service ? 'Videos' : 'Images'}: ${report.imagesCount}, without a local file: ${report.withoutLocalFile}`);
  printList('Not uploaded, run "cit sync"', report.notUploaded);
  printMissing(report);
  printList('🟡 The local file is changed. The dashboard can upload it as a new video', report.changed);
  printList(`🟡 Not on ${report.service} yet. The dashboard can move them`, report.notMoved);
  printList(`🟡 The local file is an old version${report.service ? '' : ', update it with "Download remotes" in the dashboard'}`, report.outdated);
  Object.entries(report.notChecked).forEach(([reason, count]) => {
    console.log(`  Not checked: ${count}, ${reason}`);
  });
}

/**
 * @param {string[]} args
 * @returns {Promise<number>} 1 if there are problems
 */
export async function check(args) {
  let { values: { offline } } = parseArgs({
    args,
    options: {
      offline: {
        type: 'boolean',
      },
    },
  });
  let { collectionIds, getCollection } = await import('../CFG.js');
  let isFailed = false;
  for (let id of collectionIds) {
    let report = await checkCollection(getCollection(id), {
      isOffline: offline,
    });
    printReport(report);
    isFailed ||= hasProblems(report);
  }
  return isFailed ? 1 : 0;
}

export default check;
