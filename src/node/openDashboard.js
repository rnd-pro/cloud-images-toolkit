import fs from 'fs';
import os from 'os';
import path from 'path';
import { WebSocket } from 'ws';
import { getContentHash } from './files.js';

/** Any address of the computer can be a wildcard, a client needs a real one */
const WILDCARD_HOSTS = ['0.0.0.0', '::'];

/**
 * The address is kept outside of the project, so it is never committed
 * @returns {string}
 */
function getAddressPath() {
  return path.join(os.tmpdir(), `cit-dashboard-${getContentHash(Buffer.from(process.cwd())).slice(0, 16)}`);
}

/**
 * Lets other CIT processes of the same project find the open dashboard
 * @param {string} host
 * @param {number} port
 */
export function saveDashboardAddress(host, port) {
  let addressPath = getAddressPath();
  let address = `${WILDCARD_HOSTS.includes(host) ? '127.0.0.1' : host}:${port}`;
  fs.rmSync(addressPath, {
    force: true,
  });
  fs.writeFileSync(addressPath, address, {
    mode: 0o600,
  });
  process.on('exit', () => {
    if (fs.existsSync(addressPath) && fs.readFileSync(addressPath, 'utf8') === address) {
      fs.rmSync(addressPath);
    }
  });
}

/**
 * @returns {Promise<string>} address of the open dashboard of this project, empty if there is none
 */
export async function findDashboard() {
  let addressPath = getAddressPath();
  // The folder for temporary files can be shared with other users
  if (!fs.existsSync(addressPath) || fs.statSync(addressPath).uid !== os.userInfo().uid) {
    return '';
  }
  let address = fs.readFileSync(addressPath, 'utf8');
  try {
    let { folder } = await (await fetch(`http://${address}/status.json`, {
      signal: AbortSignal.timeout(5000),
    })).json();
    return folder === process.cwd() ? address : '';
  } catch {
    // The file stays after a crash, and the port can belong to another program now
    return '';
  }
}

/**
 * Asks the open dashboard to upload new and changed images: two processes would upload them twice
 * @param {string} address
 * @returns {Promise<CollectionSyncResult[]>}
 */
export function syncInDashboard(address) {
  return new Promise((resolve, reject) => {
    let ws = new WebSocket(`ws://${address}`);
    ws.on('open', () => ws.send(JSON.stringify({
      cmd: 'SYNC',
    })));
    ws.on('message', (message) => {
      /** @type {WsMsg} */
      let { cmd, data } = JSON.parse(message.toString());
      if (cmd === 'SYNC_RESULT') {
        resolve(data);
        ws.close();
      }
    });
    ws.on('error', reject);
    ws.on('close', () => reject(new Error('The dashboard was closed before the end of the synchronization')));
  });
}
