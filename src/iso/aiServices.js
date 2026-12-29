/**
 * @typedef {Object} AiService
 * @property {string} name
 * @property {string} apiKeyPath
 * @property {string} keyNote - where the user gets the key
 * @property {string} [model] - the default one for pictures
 * @property {string} [textModel] - the default one for descriptions
 * @property {string[]} aspectRatios
 * @property {string[]} sizes
 * @property {string} defaultSize
 * @property {Record<string, string>} [qualities] - names by values
 * @property {string} [defaultQuality]
 * @property {number} maxReferences
 * @property {Record<string, Record<string, number | Record<string, number>>>} prices - USD for one picture by the models, sizes and qualities. Only what the service has published
 */

const ASPECT_RATIOS = [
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
];

/** The model chooses the size */
export const AUTO_SIZE = 'Auto';

/** @type {Record<AiServiceType, AiService>} */
export const AI_SERVICES = {
  gemini: {
    name: 'Google Gemini',
    apiKeyPath: './CIT_GEMINI_KEY',
    keyNote: 'A key from Google AI Studio with billing. Keep this file out of Git',
    model: 'gemini-nano-banana-3',
    textModel: 'gemini-3.1-flash-lite',
    aspectRatios: ASPECT_RATIOS,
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
  openai: {
    name: 'OpenAI',
    apiKeyPath: './CIT_OPENAI_KEY',
    keyNote: 'A key from the OpenAI platform with billing. Keep this file out of Git',
    model: 'gpt-image-2.6-sunburst',
    textModel: 'gpt-6-luna',
    aspectRatios: ASPECT_RATIOS,
    sizes: [
      '1K',
      '2K',
      '4K',
    ],
    defaultSize: '1K',
    qualities: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      xhigh: 'Very high',
      max: 'Highest',
    },
    defaultQuality: 'medium',
    maxReferences: 16,
    prices: {
      'gpt-image-2.6-sunburst': {
        '1K': {
          low: .0247,
          medium: .0435,
          high: .0527,
          xhigh: .0937,
          max: .2107,
        },
      },
    },
  },
  custom: {
    name: 'Custom AI API',
    apiKeyPath: './CIT_AI_KEY',
    keyNote: 'A key of this service. An API on this computer can work without it. Keep this file out of Git',
    aspectRatios: ASPECT_RATIOS,
    // Models take different values, so by default they get none
    sizes: [
      AUTO_SIZE,
      '1K',
      '2K',
      '4K',
    ],
    defaultSize: AUTO_SIZE,
    qualities: {
      '': 'Auto',
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    },
    defaultQuality: '',
    maxReferences: 16,
    prices: {},
  },
};

export const AI_SERVICE_TYPES = /** @type {AiServiceType[]} */ (Object.keys(AI_SERVICES));

/** Pictures of one request */
export const MAX_AI_PICTURES = 4;

/** Used if the settings have no other number */
export const AGENT_IMAGES_PER_DAY = 20;

export default AI_SERVICES;
