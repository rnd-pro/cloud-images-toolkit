import { AGENT_IMAGES_PER_DAY, AI_SERVICES } from '../iso/aiServices.js';

/** @typedef {{ name: string, fields: import('./settingFields.js').SettingField[] }} SettingGroup */

/**
 * @param {string} id
 * @returns {SettingGroup}
 */
function createServiceGroup(id) {
  let { name, keyNote, apiKeyPath, model, textModel } = AI_SERVICES[/** @type {AiServiceType} */ (id)];
  return {
    name,
    fields: [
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
        placeholder: model,
      },
      {
        id: `ai.${id}.textModel`,
        name: 'Model for descriptions',
        control: 'text',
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
  ...Object.keys(AI_SERVICES).map(createServiceGroup),
];

export default AI_SETTING_GROUPS;
