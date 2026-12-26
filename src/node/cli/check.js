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
function printReport(report) {
  console.log(`${hasProblems(report) ? '🔴' : '✅'} [${report.name}]`);
  if (report.error) {
    console.log(`  ${report.error}`);
    return;
  }
  console.log(`  Images: ${report.imagesCount}, without a local file: ${report.withoutLocalFile}`);
  printList('Not uploaded, run "cit sync"', report.notUploaded);
  printList('Missing on the CDN', report.missingOnCdn);
  if (report.imagesCount > 1 && report.missingOnCdn.length === report.imagesCount) {
    console.log('    No image is available, so check "imgUrlTemplate" and "variants" in the config first');
  } else if (report.missingOnCdn.length) {
    console.log(`    With a local file: ${report.canUploadAgain.length}. To upload them again, press "Upload again" in the problem report of the dashboard`);
  }
  printList('🟡 The local file is an old version, update it with "Download remotes" in the dashboard', report.outdated);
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
  let { configs, getCollection } = await import('../CFG.js');
  let isFailed = false;
  for (let i = 0; i < configs.length; i++) {
    let report = await checkCollection(getCollection(i), {
      isOffline: offline,
    });
    printReport(report);
    isFailed ||= hasProblems(report);
  }
  return isFailed ? 1 : 0;
}

export default check;
