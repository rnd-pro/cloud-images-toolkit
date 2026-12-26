import fs from 'fs';
import path from 'path';
import { fillTpl } from '../iso/fillTpl.js';
import { resolveConnector } from './connectors/index.js';

const REQUIRED_FIELDS = [
  'syncDataPath',
  'imgSrcFolder',
  'variants',
  'imgTypes',
];

/** Templates that are used in the dashboard and in the code for web pages */
const PUBLIC_URL_FIELDS = [
  'imgUrlTemplate',
  'previewUrlTemplate',
  'originalUrlTemplate',
  'imsUrlTemplate',
];

/**
 * @param {CITConfig} cfg
 * @returns {string}
 */
function readApiKey({ apiKeyEnv, apiKeyPath }) {
  let envKey = apiKeyEnv && process.env[apiKeyEnv]?.trim();
  if (envKey) {
    return envKey;
  }
  let keyPath = apiKeyPath && path.resolve(apiKeyPath);
  if (keyPath && fs.existsSync(keyPath)) {
    return fs.readFileSync(keyPath, 'utf8').trim();
  }
  throw new Error([
    apiKeyEnv && `The environment variable with the API key is not set: ${apiKeyEnv}.`,
    keyPath && `API key file not found: ${keyPath}. Create the file or update "apiKeyPath" in cit-config.json.`,
  ].filter(Boolean).join(' '));
}

/**
 * @param {CITConfig} profile - values from the config file, they are not changed
 * @param {number} [index=0]
 * @returns {Promise<Collection>}
 */
export async function createCollection(profile, index = 0) {
  let cfg = structuredClone(profile);
  let missing = REQUIRED_FIELDS.filter((field) => !(field in cfg));
  if (!cfg.apiKeyPath && !cfg.apiKeyEnv) {
    missing.push('apiKeyPath or apiKeyEnv');
  }
  if (missing.length) {
    throw new Error(`Missing required fields in cit-config.json: ${missing.join(', ')}`);
  }

  let connector = await resolveConnector(cfg);
  cfg.apiKey = readApiKey(cfg);
  connector.parseApiKey?.(cfg.apiKey);
  connector.applyDefaults?.(cfg);
  if (cfg.cdn && !cfg.imgUrlTemplate) {
    throw new Error('Missing required field in cit-config.json: imgUrlTemplate');
  }

  cfg.previewUrlTemplate ??= cfg.imgUrlTemplate;
  PUBLIC_URL_FIELDS.filter((field) => cfg[field]).forEach((field) => {
    cfg[field] = fillTpl(cfg[field], {
      PROJECT: cfg.projectId || '',
    });
  });
  cfg.name ||= cfg.imgSrcFolder.replace(/\/+$/, '').split('/').pop() || `Collection ${index}`;

  return {
    cfg,
    connector,
  };
}

export default createCollection;
