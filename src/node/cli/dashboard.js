import fs from 'fs';
import { spawn } from 'child_process';
import { CONFIG_FILE } from '../config.js';
import { getPath } from '../getPath.js';
import { findDashboard } from '../openDashboard.js';
import { ask } from './ask.js';
import { init } from './init.js';

const RESTART_CODE = 2;

/**
 * Runs the server in a separate process, so it can restart with a new config
 * @returns {Promise<number>}
 */
function runServer() {
  /** @type {import('child_process').ChildProcess} */
  let child;
  let port = 0;

  ['SIGINT', 'SIGTERM'].forEach((signal) => {
    process.on(signal, () => {
      child?.kill(/** @type {NodeJS.Signals} */ (signal));
      process.exit(0);
    });
  });

  return new Promise((resolve, reject) => {
    let start = () => {
      child = spawn(process.execPath, [getPath('./src/node/serve.js')], {
        stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
        env: {
          ...process.env,
          // The opened dashboard reloads after a restart and expects the same address
          ...(port && {
            CIT_HTTP_PORT: String(port),
          }),
        },
      });
      child.on('message', (message) => {
        port = /** @type {{ port: number }} */ (message).port;
      });
      child.on('error', (error) => reject(new Error(`Failed to start CIT: ${error.message}`)));
      child.on('exit', (code) => {
        if (code === RESTART_CODE) {
          console.log('🔄 Restarting CIT server...');
          start();
        } else {
          resolve(code || 0);
        }
      });
    };
    start();
  });
}

/** @returns {Promise<number>} */
export async function dashboard() {
  if (!fs.existsSync(CONFIG_FILE)) {
    let isAgreed = process.stdin.isTTY && /^y/i.test(await ask(`🟡 There is no ${CONFIG_FILE} in this folder. Create it? [Y/n] `, 'y'));
    if (!isAgreed) {
      throw new Error(`CIT config not found: ${CONFIG_FILE}. Run "cit init" in the root folder of your project to create it.`);
    }
    return init([]);
  }
  let openDashboard = await findDashboard();
  if (openDashboard) {
    console.log(`✅ The dashboard of this project is already open at http://${openDashboard.address}`);
    return 0;
  }
  return runServer();
}

export default dashboard;
