import path from 'path';
import { AI_SERVICES } from '../../iso/aiServices.js';
import { customAi } from '../connectors/customAi.js';
import { gemini } from '../connectors/gemini.js';
import { loadModule } from '../connectors/loadModule.js';
import { openai } from '../connectors/openai.js';

/** @type {Record<AiServiceType, AiConnector>} */
const AI_CONNECTORS = {
  gemini,
  openai,
  custom: customAi,
};

/** Modules of the users by their full paths
 * @type {Map<string, AiModule>} */
let modules = new Map();

/** @param {string} modulePath */
export async function loadAiModule(modulePath) {
  modules.set(path.resolve(modulePath), await loadModule(modulePath, 'AI module', [
    'createImage',
  ]));
}

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 */
let getModule = (ai, service) => service === 'custom' && ai.custom.module ? modules.get(path.resolve(ai.custom.module)) : null;

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @returns {AiConnector}
 */
export let getAiConnector = (ai, service) => getModule(ai, service) || AI_CONNECTORS[service];

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @returns {import('../../iso/aiServices.js').AiService} with the values of the user's module
 */
export function getAiService(ai, service) {
  let defaults = AI_SERVICES[service];
  if (service !== 'custom') {
    return defaults;
  }
  let { name, aspectRatios, sizes, qualities, maxReferences } = getModule(ai, service) || {};
  let { apiUrl } = ai.custom;
  return {
    ...defaults,
    name: name || apiUrl && new URL(apiUrl).hostname || defaults.name,
    aspectRatios: aspectRatios || defaults.aspectRatios,
    sizes: sizes || defaults.sizes,
    defaultSize: sizes?.[0] || defaults.defaultSize,
    qualities: qualities || defaults.qualities,
    defaultQuality: qualities ? Object.keys(qualities)[0] : defaults.defaultQuality,
    maxReferences: maxReferences ?? defaults.maxReferences,
  };
}
