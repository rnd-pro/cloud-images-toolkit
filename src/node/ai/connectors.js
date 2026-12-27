import { gemini } from '../connectors/gemini.js';
import { openai } from '../connectors/openai.js';

/** @type {Record<AiServiceType, AiConnector>} */
export const AI_CONNECTORS = {
  gemini,
  openai,
};

export default AI_CONNECTORS;
