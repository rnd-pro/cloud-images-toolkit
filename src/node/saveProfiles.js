import net from 'net';
import { configHash, host, profiles } from './CFG.js';
import { CONFIG_FILE, getConfigHash, readRawConfig } from './config.js';
import { ConfigError } from './ConfigError.js';
import { checkAiFolder } from './createAiConfig.js';
import { createCollection } from './createCollection.js';
import { checkVideoPaths, createVideoCollection } from './createVideoCollection.js';
import { writeFileSafely } from './files.js';

const LISTS = [
  'variants',
  'imgTypes',
];

/**
 * CIT does not start with an address that can not be used
 * @param {string} address
 * @param {number} port
 */
async function checkAddress(address, port) {
  let server = net.createServer();
  await /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
    server.once('error', (/** @type {NodeJS.ErrnoException} */ error) => reject(error.code === 'EADDRINUSE'
      ? new ConfigError(`Port ${port} is already in use`, {
        httpPort: 'Another program uses this port',
      })
      : new ConfigError(`The dashboard can not use the address ${address}`, {
        host: 'This address can not be used',
      })));
    server.listen(port, address, () => server.close(() => resolve()));
  }));
}

/**
 * @param {CITConfig} profile
 * @param {number} index
 */
async function checkProfile(profile, index) {
  if (profile?.constructor !== Object) {
    throw new Error('Invalid collection profile');
  }
  await createCollection(profile, index);
  await createVideoCollection(profile, '');
  let { imgUrlTemplate, httpPort = 0 } = profile;
  let wrongList = LISTS.find((field) => {
    return !Array.isArray(profile[field]) || !profile[field].length || !profile[field].every((item) => item && typeof item === 'string');
  });
  if (wrongList) {
    throw new ConfigError(`"${wrongList}" has to be a list of texts`, {
      [wrongList]: 'Add at least one value',
    });
  }
  if (imgUrlTemplate && !imgUrlTemplate.includes('{UID}')) {
    throw new ConfigError('"imgUrlTemplate" has no {UID}', {
      imgUrlTemplate: 'Add {UID}, otherwise all images have the same URL',
    });
  }
  if (!Number.isInteger(httpPort) || httpPort < 0 || httpPort > 65535) {
    throw new ConfigError(`Wrong port: ${httpPort}`, {
      httpPort: 'A number from 1 to 65535',
    });
  }
}

/**
 * Nothing is saved if one of the profiles is wrong
 * @param {Record<string, CITConfig>} changes - by the indexes of the collections
 * @param {number} usedPort - of this server
 * @returns {Promise<{ errors: ProfileError[], port?: number }>} the port is here if it is changed
 */
export async function saveProfiles(changes, usedPort) {
  if (getConfigHash() !== configHash) {
    throw new Error(`${CONFIG_FILE} was changed outside of the dashboard. Restart CIT to see its values, then change the settings again.`);
  }
  let newProfiles = profiles.map((profile, index) => changes[index] ?? profile);
  /** @type {ProfileError[]} */
  let errors = [];

  /**
   * @param {number} collectionIndex
   * @param {() => Promise<void>} check
   */
  let run = async (collectionIndex, check) => {
    try {
      await check();
    } catch (error) {
      errors.push({
        collectionIndex,
        text: error.message,
        fields: error.fields || {},
      });
    }
  };

  let indexes = Object.keys(changes).map(Number).filter((index) => profiles[index]);
  for (let index of indexes) {
    await run(index, async () => {
      await checkProfile(changes[index], index);
      checkVideoPaths(newProfiles, index);
      checkAiFolder(newProfiles, index);
    });
  }

  // One dashboard has all collections, the first value is used
  let portIndex = newProfiles.findIndex(({ httpPort }) => httpPort);
  let hostIndex = newProfiles.findIndex((profile) => profile.host);
  let newPort = newProfiles[portIndex]?.httpPort || usedPort;
  let port = newPort === usedPort ? undefined : newPort;
  let newHost = newProfiles[hostIndex]?.host || '127.0.0.1';
  if (!errors.length && (newHost !== host || port)) {
    await run(Math.max(newHost === host ? portIndex : hostIndex, 0), () => checkAddress(newHost, port || 0));
  }
  if (errors.length) {
    return {
      errors,
    };
  }

  let rawConfig = readRawConfig();
  let savedProfiles = newProfiles.map((profile, index) => ({
    ...profile,
    // The browser does not get it
    ...(profiles[index].apiKey && {
      apiKey: profiles[index].apiKey,
    }),
  }));
  writeFileSafely(CONFIG_FILE, JSON.stringify(Array.isArray(rawConfig) ? savedProfiles : savedProfiles[0], null, 2));
  return {
    errors,
    port,
  };
}

export default saveProfiles;
