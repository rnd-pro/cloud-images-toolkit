import path from 'path';
import { fillTpl } from '../iso/fillTpl.js';
import { ConfigError } from './ConfigError.js';
import { createAiConfig } from './createAiConfig.js';
import { resolveConnector } from './connectors/index.js';
import { readKey } from './readKey.js';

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
  let key = readKey({
    apiKeyEnv,
    apiKeyPath,
  });
  if (key !== null) {
    return key;
  }
  let keyPath = apiKeyPath && path.resolve(apiKeyPath);
  throw new ConfigError([
    apiKeyEnv && `The environment variable with the API key is not set: ${apiKeyEnv}.`,
    keyPath && `API key file not found: ${keyPath}. Create the file or update "apiKeyPath" in cit-config.json.`,
  ].filter(Boolean).join(' '), {
    ...(apiKeyEnv && {
      apiKeyEnv: 'This variable is not set',
    }),
    ...(keyPath && {
      apiKeyPath: `File not found: ${keyPath}`,
    }),
  });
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
    missing.push('apiKeyPath');
  }
  if (missing.length) {
    throw ConfigError.missing(missing, missing.join(', ').replace('apiKeyPath', 'apiKeyPath or apiKeyEnv'));
  }

  let connector = await ConfigError.check('cdn', () => resolveConnector(cfg));
  cfg.apiKey = readApiKey(cfg);
  await ConfigError.check(cfg.apiKeyPath ? 'apiKeyPath' : 'apiKeyEnv', () => connector.parseApiKey?.(cfg.apiKey));
  connector.applyDefaults?.(cfg);
  if (cfg.cdn && !cfg.imgUrlTemplate) {
    throw ConfigError.missing([
      'imgUrlTemplate',
    ]);
  }

  cfg.previewUrlTemplate ??= cfg.imgUrlTemplate;
  PUBLIC_URL_FIELDS.filter((field) => cfg[field]).forEach((field) => {
    cfg[field] = fillTpl(cfg[field], {
      PROJECT: cfg.projectId || '',
    });
  });
  cfg.ai = await createAiConfig(cfg.ai);
  cfg.aiService = cfg.ai?.service;
  cfg.name ||= cfg.imgSrcFolder.replace(/\/+$/, '').split('/').pop() || `Collection ${index}`;

  return {
    cfg,
    connector,
  };
}

export default createCollection;
