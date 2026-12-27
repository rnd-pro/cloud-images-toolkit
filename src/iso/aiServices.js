/**
 * @typedef {Object} AiService
 * @property {string} name
 * @property {string} apiKeyPath
 * @property {string} model - the default one for pictures
 * @property {string} textModel - the default one for descriptions
 * @property {string[]} aspectRatios
 * @property {string[]} sizes
 * @property {string} defaultSize
 * @property {number} maxReferences
 * @property {Record<string, Record<string, number>>} prices - USD for one picture by the models and sizes
 */

/** @type {Record<AiServiceType, AiService>} */
export const AI_SERVICES = {
  gemini: {
    name: 'Google Gemini',
    apiKeyPath: './CIT_GEMINI_KEY',
    model: 'gemini-nano-banana-3',
    textModel: 'gemini-3.1-flash-lite',
    aspectRatios: [
      '1:1',
      '4:3',
      '3:2',
      '16:9',
      '21:9',
      '5:4',
      '3:4',
      '2:3',
      '9:16',
      '4:5',
    ],
    sizes: [
      '1K',
      '2K',
      '4K',
    ],
    defaultSize: '1K',
    maxReferences: 14,
    prices: {
      'gemini-nano-banana-3': {
        '1K': .0336,
        '2K': .0504,
        '4K': .113,
      },
    },
  },
};

/** Pictures of one request */
export const MAX_AI_PICTURES = 4;

/** Used if the settings have no other number */
export const AGENT_IMAGES_PER_DAY = 20;

export default AI_SERVICES;
