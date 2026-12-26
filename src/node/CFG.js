import { CONFIG_FILE, getConfigHash, readProfiles } from './config.js';
import { createCollection } from './createCollection.js';

/** @type {CITConfig[]} */
let profiles;
try {
  profiles = readProfiles();
} catch (error) {
  console.error(`🔴 ${error.message}`);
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

/** Settings of this process belong to this version of the config */
export const configHash = getConfigHash();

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
