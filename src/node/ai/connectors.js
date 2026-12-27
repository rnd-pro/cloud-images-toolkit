import { gemini } from '../connectors/gemini.js';

/** @type {Record<AiServiceType, AiConnector>} */
export const AI_CONNECTORS = {
  gemini,
};

export default AI_CONNECTORS;
