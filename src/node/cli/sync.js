import { parseArgs } from 'util';
import { findDashboard, runDashboardCommand } from '../openDashboard.js';

/**
 * @param {string[]} args
 * @returns {Promise<number>} 1 if some images are not uploaded
 */
export async function sync(args) {
  parseArgs({
    args,
  });
  let dashboard = await findDashboard();
  if (dashboard) {
    console.log(`The dashboard is open at http://${dashboard.address}, it uploads the images`);
  }
  /** @type {CollectionSyncResult[]} */
  let results = await runDashboardCommand(dashboard, 'SYNC');

  results.forEach(({ name, isVideo, done, failed, errors, error }) => {
    if (dashboard) {
      // Without the dashboard they are already in the output
      errors.forEach((text) => console.error(`🔴 [${name}] ${text}`));
    }
    if (error) {
      console.error(`🔴 [${name}] ${error}`);
    } else {
      console.log(`${failed ? '🔴' : '✅'} [${name}] Updated ${isVideo ? 'videos' : 'images'}: ${done}, failed: ${failed}`);
    }
  });
  return results.some(({ failed, error }) => failed || error) ? 1 : 0;
}

export default sync;
