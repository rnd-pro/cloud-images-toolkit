import { AI_SERVICES } from '../../iso/aiServices.js';
import { readKey } from '../readKey.js';

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @returns {string} empty if the key is there
 */
export function getKeyProblem(ai, service) {
  let { apiKeyPath, apiKeyEnv } = ai[service];
  if (readKey(ai[service])) {
    return '';
  }
  return `Save the API key of ${AI_SERVICES[service].name} as ${apiKeyPath}${apiKeyEnv ? `, or set the variable ${apiKeyEnv}` : ''}`;
}

/**
 * @param {AiConfig} ai
 * @param {AiServiceType} service
 * @returns {AiAccount}
 */
export function getAccount(ai, service) {
  let problem = getKeyProblem(ai, service);
  if (problem) {
    throw new Error(problem);
  }
  return {
    ...ai[service],
    apiKey: readKey(ai[service]),
  };
}

export default getKeyProblem;
