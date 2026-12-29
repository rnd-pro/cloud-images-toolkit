import { readKey } from '../readKey.js';
import { getAiService } from './connectors.js';

const LOCAL_HOSTS = [
  'localhost',
  '127.0.0.1',
  '[::1]',
];

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @param {'model' | 'textModel'} modelField
 * @returns {string} what is missing in the settings, a module decides about its models itself
 */
function getSettingProblem(ai, service, modelField) {
  let { apiUrl, module, [modelField]: model } = ai[service];
  if (service !== 'custom' || module) {
    return '';
  }
  return !apiUrl ? 'Write the address of the custom API in the settings'
    : !model ? `Write the model for ${modelField === 'model' ? 'images' : 'descriptions'} in the settings of the custom API`
    : '';
}

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @returns {boolean}
 */
function isKeyNeeded(ai, service) {
  let { apiUrl, module } = ai[service];
  return service !== 'custom' || !module && !LOCAL_HOSTS.includes(new URL(apiUrl).hostname);
}

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @param {'model' | 'textModel'} [modelField]
 * @returns {string} empty if the service can be used
 */
export function getKeyProblem(ai, service, modelField = 'model') {
  let problem = getSettingProblem(ai, service, modelField);
  if (problem || readKey(ai[service]) || !isKeyNeeded(ai, service)) {
    return problem;
  }
  let { apiKeyPath, apiKeyEnv } = ai[service];
  return `Save the API key of ${getAiService(ai, service).name} as ${apiKeyPath}${apiKeyEnv ? `, or set the variable ${apiKeyEnv}` : ''}`;
}

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @param {'model' | 'textModel'} [modelField] - the model that is needed
 * @returns {AiAccount}
 */
export function getAccount(ai, service, modelField) {
  let problem = getKeyProblem(ai, service, modelField);
  if (problem) {
    throw new Error(problem);
  }
  return {
    ...ai[service],
    apiKey: readKey(ai[service]) || '',
  };
}

export default getKeyProblem;
