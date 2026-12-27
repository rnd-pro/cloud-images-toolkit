import { AGENT_IMAGES_PER_DAY, AI_SERVICES } from '../iso/aiServices.js';

/** @type {{ name: string, fields: import('./settingFields.js').SettingField[] }} */
export const AI_SETTINGS = {
  name: 'AI tools',
  fields: [
    {
      id: 'ai.service',
      name: 'Service',
      control: 'select',
      note: 'Makes images in the AI Tools tab, and suggests descriptions. You pay the service for each request',
      options: {
        '': 'Not used',
        ...Object.fromEntries(Object.entries(AI_SERVICES).map(([type, { name }]) => [type, name])),
      },
    },
    {
      id: 'ai.apiKeyPath',
      name: 'API key file',
      control: 'text',
      note: 'A key from Google AI Studio with billing. Keep this file out of Git',
      placeholder: AI_SERVICES.gemini.apiKeyPath,
    },
    {
      id: 'ai.apiKeyEnv',
      name: 'API key variable',
      control: 'text',
      note: 'Name of the environment variable with the key. It is used before the file',
    },
    {
      id: 'ai.language',
      name: 'Language',
      control: 'text',
      note: 'Of the suggested descriptions and tags',
      placeholder: 'English',
    },
    {
      id: 'ai.model',
      name: 'Model for images',
      control: 'text',
      placeholder: AI_SERVICES.gemini.model,
    },
    {
      id: 'ai.textModel',
      name: 'Model for descriptions',
      control: 'text',
      placeholder: AI_SERVICES.gemini.textModel,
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
};

export default AI_SETTINGS;
