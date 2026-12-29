import { AGENT_IMAGES_PER_DAY, AI_SERVICE_TYPES, AI_SERVICES } from '../iso/aiServices.js';

/** @typedef {import('./settingFields.js').SettingField} SettingField */
/** @typedef {{ name: string, fields: SettingField[] }} SettingGroup */

/** @type {SettingField[]} */
const CUSTOM_API_FIELDS = [
  {
    id: 'ai.custom.apiUrl',
    name: 'Address',
    control: 'text',
    note: 'OpenRouter, or any service or program with the API of OpenAI',
    placeholder: 'https://openrouter.ai/api/v1',
  },
  {
    id: 'ai.custom.module',
    name: 'Own module',
    control: 'text',
    note: 'For any other API: a JavaScript file that sends the requests. It runs with your rights',
    placeholder: './my-ai.js',
  },
];

/**
 * @param {AiServiceType} id
 * @returns {SettingGroup}
 */
function createServiceGroup(id) {
  let { name, keyNote, apiKeyPath, model, textModel } = AI_SERVICES[id];
  let isCustom = id === 'custom';
  return {
    name,
    fields: [
      ...isCustom ? CUSTOM_API_FIELDS : [],
      {
        id: `ai.${id}.apiKeyPath`,
        name: 'API key file',
        control: 'text',
        note: keyNote,
        placeholder: apiKeyPath,
      },
      {
        id: `ai.${id}.apiKeyEnv`,
        name: 'API key variable',
        control: 'text',
        note: 'Name of the environment variable with the key. It is used before the file',
      },
      {
        id: `ai.${id}.model`,
        name: 'Model for images',
        control: 'text',
        note: isCustom ? 'The exact name from the service' : '',
        placeholder: model,
      },
      {
        id: `ai.${id}.textModel`,
        name: 'Model for descriptions',
        control: 'text',
        note: isCustom ? 'It has to understand images' : '',
        placeholder: textModel,
      },
    ],
  };
}

/** @type {SettingGroup[]} */
export const AI_SETTING_GROUPS = [
  {
    name: 'AI tools',
    fields: [
      {
        id: 'ai.service',
        name: 'Main service',
        control: 'select',
        note: 'Suggests descriptions and works for AI agents. For your own requests you can choose between all services that have a key. You pay the service for each request',
        options: {
          '': 'Not used',
          ...Object.fromEntries(Object.entries(AI_SERVICES).map(([type, { name }]) => [type, name])),
        },
      },
      {
        id: 'ai.language',
        name: 'Language',
        control: 'text',
        note: 'Of the suggested descriptions and tags',
        placeholder: 'English',
      },
      {
        id: 'ai.folder',
        name: 'Folder',
        control: 'text',
        note: 'The results with their prompts stay here until you delete them. Keep it out of Git',
        placeholder: './cit-ai/',
      },
      {
        id: 'ai.allowAgents',
        name: 'AI agents can make images',
        control: 'switch',
        note: 'You pay the service for each of them. The agents can save them to the collection as new images',
        defaultValue: false,
      },
      {
        id: 'ai.agentImagesPerDay',
        name: 'Images per day for AI agents',
        control: 'number',
        note: 'Your own requests are not counted',
        placeholder: String(AGENT_IMAGES_PER_DAY),
      },
    ],
  },
  ...AI_SERVICE_TYPES.map(createServiceGroup),
];

export default AI_SETTING_GROUPS;
