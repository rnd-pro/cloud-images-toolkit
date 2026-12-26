import fs from 'fs';
import path from 'path';
import { getContentHash } from './files.js';

export const CONFIG_FILE = 'cit-config.json';

/**
 * @returns {CITConfig[]} values from the config file of the current folder, without defaults and API keys
 */
export function readProfiles() {
  let configPath = path.resolve(CONFIG_FILE);
  if (!fs.existsSync(configPath)) {
    throw new Error(`CIT config not found: ${configPath}. Run "cit init" in the root folder of your project to create it.`);
  }
  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (error) {
    throw new Error(`Failed to parse ${CONFIG_FILE}: ${error.message}`);
  }
  let profiles = [config].flat();
  if (!profiles.length) {
    throw new Error(`${CONFIG_FILE} contains an empty array`);
  }
  return profiles;
}

/** @returns {string} shows if the config was changed after the start */
export function getConfigHash() {
  return getContentHash(fs.readFileSync(CONFIG_FILE));
}
