import { getVideoId } from '../iso/collectionId.js';
import { CONFIG_FILE, getConfigHash, readProfiles } from './config.js';
import { checkAiFolder } from './createAiConfig.js';
import { createCollection } from './createCollection.js';
import { checkVideoPaths, createVideoCollection } from './createVideoCollection.js';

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
/** @type {Map<string, Collection>} */
let videoCollections = new Map();

for (let [i, profile] of profiles.entries()) {
  let label = profile.name || `Collection #${i}`;
  try {
    let { cfg, connector } = await createCollection(profile, i);
    configs.push(cfg);
    connectors.push(connector);
    checkVideoPaths(profiles, i);
    checkAiFolder(profiles, i);
    let videos = await createVideoCollection(cfg, cfg.name);
    if (videos) {
      videoCollections.set(getVideoId(i), {
        ...videos,
        images: {
          cfg,
          connector,
        },
      });
    }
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

/**
 * Images and videos of all collections
 * @type {CollectionId[]}
 */
export const collectionIds = configs.flatMap((_, i) => videoCollections.has(getVideoId(i)) ? [
  i,
  getVideoId(i),
] : [
  i,
]);

/**
 * By the IDs of the collections
 * @type {Record<string, CITConfig>}
 */
export const videoConfigs = Object.fromEntries([...videoCollections].map(([id, { cfg }]) => [id, cfg]));

/** Settings of this process belong to this version of the config */
export const configHash = getConfigHash();

/** The first config that defines the port wins, then the port used before a restart. 0 means any free port */
export const port = configs.find((cfg) => cfg.httpPort)?.httpPort || Number(process.env.CIT_HTTP_PORT) || 0;

/** The dashboard can delete images and change files, so it is not visible to the network by default */
export const host = configs.find((c) => c.host)?.host || '127.0.0.1';

/**
 * @param {CollectionId} [index=0]
 * @returns {Collection}
 */
export function getCollection(index = 0) {
  if (videoCollections.has(String(index))) {
    return videoCollections.get(String(index));
  }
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
