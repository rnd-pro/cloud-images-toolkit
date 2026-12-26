import { getCollection } from '../CFG.js';
import { findDashboard, runDashboardCommand } from '../openDashboard.js';

/**
 * @param {WsCmdType} cmd
 * @param {any} [data]
 * @returns {Promise<any>}
 */
export async function runChange(cmd, data) {
  return runDashboardCommand(await findDashboard(), cmd, data);
}

/** @param {number} [collection] */
export function checkDeletionAllowed(collection) {
  let { name, allowAgentDelete } = getCollection(collection).cfg;
  if (!allowAgentDelete) {
    throw new Error(`Deletion by agents is turned off for the collection "${name}". Only the user can turn it on.`);
  }
}
