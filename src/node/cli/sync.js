import { parseArgs } from 'util';
import { findDashboard, syncInDashboard } from '../openDashboard.js';

/**
 * @param {string[]} args
 * @returns {Promise<number>} 1 if some images are not uploaded
 */
export async function sync(args) {
  parseArgs({
    args,
  });
  /** @type {CollectionSyncResult[]} */
  let results;
  let address = await findDashboard();
  if (address) {
    console.log(`The dashboard is open at http://${address}, it uploads the images`);
    results = await syncInDashboard(address);
  } else {
    let { FolderSync } = await import('../FolderSync.js');
    results = await FolderSync.syncAll();
  }

  results.forEach(({ name, done, failed, error }) => {
    if (error) {
      console.error(`🔴 [${name}] ${error}`);
    } else {
      console.log(`${failed ? '🔴' : '✅'} [${name}] Updated images: ${done}, failed: ${failed}`);
    }
  });
  return results.some(({ failed, error }) => failed || error) ? 1 : 0;
}

export default sync;
