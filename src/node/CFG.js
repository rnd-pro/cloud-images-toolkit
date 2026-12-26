import fs from 'fs';
import path from 'path';

import { getPath } from './getPath.js';
import { createInterface } from 'readline';
import { createCollection } from './createCollection.js';

const CONFIG_FILE = 'cit-config.json';
const configPath = path.resolve(process.cwd(), CONFIG_FILE);

if (!fs.existsSync(configPath)) {
  let refPath = getPath('./cit-config_REFERENCE.json');
  if (fs.existsSync(refPath)) {
    console.log(`🟡 CIT config not found: ${configPath}`);
    let rl = createInterface({ input: process.stdin, output: process.stdout });
    await /** @type {Promise<void>} */ (new Promise((resolve) => {
      rl.question('   Create config from reference template? [Y/n] ', (answer) => {
        rl.close();
        if (!answer || answer.toLowerCase() === 'y') {
          fs.copyFileSync(refPath, configPath);
          console.log(`   ✅ Created ${CONFIG_FILE} — please edit it with your settings.`);
          process.exit(0);
        }
        resolve();
      });
    }));
  }
  console.error(`🔴 CIT config not found: ${configPath}`);
  console.error(`   Create a "${CONFIG_FILE}" in your project root.`);
  process.exit(1);
}

let rawConfig;
try {
  rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
} catch (err) {
  console.error(`🔴 Failed to parse ${CONFIG_FILE}: ${err.message}`);
  process.exit(1);
}

/**
 * Values from the config file, without defaults and API keys
 * @type {CITConfig[]}
 */
let profiles = Array.isArray(rawConfig) ? rawConfig : [rawConfig];

if (!profiles.length) {
  console.error(`🔴 ${CONFIG_FILE} contains an empty array`);
  process.exit(1);
}

/** @type {CITConfig[]} */
let configs = [];
/** @type {CdnConnector[]} */
let connectors = [];

for (let [i, profile] of profiles.entries()) {
  let label = profile.name || `Collection #${i}`;
  try {
    let { cfg, connector } = await createCollection(profile, i);
    configs.push(cfg);
    connectors.push(connector);
    if (cfg.cdn) {
      console.log(`✅ [${label}] CDN connector: ${connector.name || cfg.cdn}`);
    }
  } catch (err) {
    console.error(`🔴 [${label}] ${err.message}`);
    process.exit(1);
  }
}

if (configs.some((cfg) => cfg.wsPort)) {
  console.log(`🟡 "wsPort" is not used any more, the dashboard needs only "httpPort". You can remove it from ${CONFIG_FILE}.`);
}

export { configs, connectors, profiles };

/** The first config that defines the port wins, then the port used before a restart. 0 means any free port */
export const port = configs.find((cfg) => cfg.httpPort)?.httpPort || Number(process.env.CIT_HTTP_PORT) || 0;

/** The dashboard can delete images and change files, so it is not visible to the network by default */
export const host = configs.find((c) => c.host)?.host || '127.0.0.1';

/**
 * @param {number} [index=0]
 * @returns {Collection}
 */
export function getCollection(index = 0) {
  if (!configs[index]) {
    throw new Error(`Unknown collection: ${index}`);
  }
  return {
    cfg: configs[index],
    connector: connectors[index],
  };
}

/**
 * @type {CITConfig}
 */
export const CFG = configs[0];

/** @type {CdnConnector} */
export const cdnConnector = connectors[0];

export default CFG;
