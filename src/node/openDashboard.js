import fs from 'fs';
import os from 'os';
import path from 'path';
import { WebSocket } from 'ws';
import { CONFIG_FILE, getConfigHash } from './config.js';
import { getContentHash } from './files.js';

/** AI agents start programs without `TMPDIR`, so `os.tmpdir()` can be another folder for them */
const TMP_DIR = process.platform === 'win32' ? os.tmpdir() : '/tmp';

/** Any address of the computer can be a wildcard, a client needs a real one */
const WILDCARD_HOSTS = ['0.0.0.0', '::'];

/**
 * The address is kept outside of the project, so it is never committed
 * @returns {string}
 */
function getAddressPath() {
  return path.join(TMP_DIR, `cit-dashboard-${getContentHash(Buffer.from(process.cwd())).slice(0, 16)}`);
}

/**
 * Lets other CIT processes of the same project find the open dashboard
 * @param {string} host
 * @param {number} port
 */
export function saveDashboardAddress(host, port) {
  let addressPath = getAddressPath();
  let address = `${WILDCARD_HOSTS.includes(host) ? '127.0.0.1' : host}:${port}`;
  try {
    fs.rmSync(addressPath, {
      force: true,
    });
    fs.writeFileSync(addressPath, address, {
      mode: 0o600,
      flag: 'wx',
    });
  } catch (error) {
    console.log(`🟡 "cit sync" and "cit mcp" can not find this dashboard and work without it: ${error.message}`);
    return;
  }
  process.on('exit', () => {
    if (fs.existsSync(addressPath) && fs.readFileSync(addressPath, 'utf8') === address) {
      fs.rmSync(addressPath);
    }
  });
}

/**
 * The folder for temporary files can be shared with other users. On Windows each user has an own one, and files have no owner ID
 * @param {string} filePath
 */
let isOwnFile = (filePath) => process.platform === 'win32' || fs.statSync(filePath).uid === os.userInfo().uid;

/**
 * @returns {Promise<OpenDashboard | null>} the open dashboard of this project
 */
export async function findDashboard() {
  let addressPath = getAddressPath();
  if (!fs.existsSync(addressPath) || !isOwnFile(addressPath)) {
    return null;
  }
  let address = fs.readFileSync(addressPath, 'utf8');
  try {
    let { folder, configHash } = await (await fetch(`http://${address}/status.json`, {
      signal: AbortSignal.timeout(5000),
    })).json();
    return folder === process.cwd() ? {
      address,
      configHash,
    } : null;
  } catch {
    // The file stays after a crash, and the port can belong to another program now
    return null;
  }
}

/**
 * @param {string} address
 * @param {WsCmdType} cmd
 * @param {any} data
 * @returns {Promise<any>} result of the command
 */
function sendToDashboard(address, cmd, data) {
  return new Promise((resolve, reject) => {
    let ws = new WebSocket(`ws://${address}`);
    ws.on('open', () => ws.send(JSON.stringify({
      cmd,
      data,
    })));
    ws.on('message', (message) => {
      /** @type {WsMsg} */
      let answer = JSON.parse(message.toString());
      if (answer.cmd !== 'RESULT') {
        return;
      }
      if (answer.data.error) {
        reject(new Error(answer.data.error));
      } else {
        resolve(answer.data.data);
      }
      ws.close();
    });
    ws.on('error', reject);
    ws.on('close', () => reject(new Error('The dashboard was closed before the end of the work')));
  });
}

/**
 * Runs a command of the dashboard. If the dashboard is open, it does the work: two processes would upload the same image twice
 * @param {OpenDashboard | null} dashboard
 * @param {WsCmdType} cmd
 * @param {any} [data]
 * @returns {Promise<any>}
 */
export async function runDashboardCommand(dashboard, cmd, data) {
  if (!dashboard) {
    let { createCommands } = await import('./createCommands.js');
    return createCommands(() => {}, () => {}, () => 0)[cmd](data);
  }
  if (dashboard.configHash !== getConfigHash()) {
    throw new Error(`${CONFIG_FILE} was changed after the start of the dashboard. Restart the dashboard at http://${dashboard.address} to use the new settings.`);
  }
  return sendToDashboard(dashboard.address, cmd, data);
}
