import path from 'path';
import { AGENT_IMAGES_PER_DAY, AI_SERVICES } from '../iso/aiServices.js';
import { loadAiModule } from './ai/connectors.js';
import { ConfigError } from './ConfigError.js';
import { isInsideFolder } from './files.js';

/**
 * @param {AiConfig} ai
 * @returns {AiConfig}
 */
export let withAiDefaults = (ai) => ({
  folder: './cit-ai/',
  agentImagesPerDay: AGENT_IMAGES_PER_DAY,
  ...ai,
  ...Object.fromEntries(Object.entries(AI_SERVICES).map(([service, { apiKeyPath, model, textModel }]) => [service, {
    apiKeyPath,
    model,
    textModel,
    ...ai[/** @type {AiServiceType} */ (service)],
  }])),
});

/** @param {AiConfig} ai */
async function checkCustomApi({ service, custom: { apiUrl, module } = {} }) {
  if (module) {
    await ConfigError.check('ai.custom.module', () => loadAiModule(module));
  }
  if (apiUrl && !/^https?:$/.test(URL.canParse(apiUrl) ? new URL(apiUrl).protocol : '')) {
    throw new ConfigError(`Wrong address of the custom AI API: ${apiUrl}`, {
      'ai.custom.apiUrl': 'Write a full address, such as https://openrouter.ai/api/v1',
    });
  }
  if (service === 'custom' && !apiUrl && !module) {
    throw new ConfigError('The custom AI API needs "apiUrl" or "module"', {
      'ai.custom.apiUrl': 'Write the address, or the path of your module',
    });
  }
}

/**
 * The key is read later, because CIT works without it
 * @param {AiConfig} [ai]
 * @returns {Promise<AiConfig | undefined>}
 */
export async function createAiConfig(ai) {
  if (!ai) {
    return undefined;
  }
  if (!Object.hasOwn(AI_SERVICES, ai.service || '')) {
    throw new ConfigError(`Unknown AI service: "${ai.service || ''}". Supported: ${Object.keys(AI_SERVICES).join(', ')}`, {
      'ai.service': 'Choose a service',
    });
  }
  await checkCustomApi(ai);
  let { agentImagesPerDay } = ai;
  if (agentImagesPerDay !== undefined && !(Number.isInteger(agentImagesPerDay) && agentImagesPerDay >= 0)) {
    throw new ConfigError('"agentImagesPerDay" has to be a whole number', {
      'ai.agentImagesPerDay': 'Write a whole number',
    });
  }
  return withAiDefaults(ai);
}

/**
 * CIT uploads everything from the image folders, and the results have to stay on this computer
 * @param {CITConfig[]} profiles
 * @param {number} index
 */
export function checkAiFolder(profiles, index) {
  let hasAiFolder = (/** @type {CITConfig} */ { imgSrcFolder }, /** @type {CITConfig} */ { ai }) => {
    let folder = ai && withAiDefaults(ai).folder;
    return Boolean(folder && imgSrcFolder) && (path.resolve(folder) === path.resolve(imgSrcFolder) || isInsideFolder(imgSrcFolder, folder));
  };
  let profile = profiles[index];
  let isFolderWrong = profiles.some((other) => hasAiFolder(other, profile));
  if (isFolderWrong || profiles.some((other) => hasAiFolder(profile, other))) {
    let field = isFolderWrong ? 'ai.folder' : 'imgSrcFolder';
    throw new ConfigError('The folder of the AI pictures is in an image folder, so CIT would upload all of them', {
      [field]: isFolderWrong ? 'Choose a folder outside of the image folders' : 'The folder of the AI pictures is in it',
    });
  }
}

export default createAiConfig;
