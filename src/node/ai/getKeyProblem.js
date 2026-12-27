import { AI_SERVICES } from '../../iso/aiServices.js';
import { readKey } from '../readKey.js';

/**
 * @param {AiConfig} ai
 * @returns {string} empty if the key is there
 */
export function getKeyProblem(ai) {
  if (readKey(ai)) {
    return '';
  }
  let { name } = AI_SERVICES[ai.service];
  return `Save the API key of ${name} as ${ai.apiKeyPath}${ai.apiKeyEnv ? `, or set the variable ${ai.apiKeyEnv}` : ''}`;
}

export default getKeyProblem;
