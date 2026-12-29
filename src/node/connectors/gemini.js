import { postToAi } from './postToAi.js';

const API_URL = 'https://generativelanguage.googleapis.com';
const API_REVISION = '2026-05-20';

/** Google counts the text of the request, base64 makes the pictures larger by a third */
const MAX_REFERENCES_SIZE = 14 * 1024 * 1024;

/**
 * @param {any} answer
 * @param {any[]} content
 * @returns {string} why there is no picture
 */
function getRefusal({ errors = [], status }, content) {
  let answerText = content.map(({ text }) => text).filter(Boolean).join(' ').trim();
  let reason = errors[0]?.message || answerText.slice(0, 300);
  return `Google made no picture. ${reason || `Change the prompt and try again${status && status !== 'completed' ? ` (${status})` : ''}`}`;
}

/**
 * @param {{ prompt: string, pictures: { bytes: Uint8Array, mimeType: string }[], responseFormat: object, model: string }} input
 * @param {AiAccount} account
 * @param {AbortSignal} [signal]
 * @returns {Promise<{ answer: any, content: any[] }>}
 */
async function send({ prompt, pictures, responseFormat, model }, { apiUrl = API_URL, apiKey }, signal) {
  let answer = await postToAi(`${apiUrl}/v1beta/interactions`, {
    owner: 'Google',
    keyStatuses: [
      401,
      403,
    ],
    signal,
    headers: {
      'x-goog-api-key': apiKey,
      'Api-Revision': API_REVISION,
    },
    body: {
      model,
      input: [
        {
          type: 'text',
          text: prompt,
        },
        ...pictures.map(({ bytes, mimeType }) => ({
          type: 'image',
          mime_type: mimeType,
          data: Buffer.from(bytes).toString('base64'),
        })),
      ],
      response_format: responseFormat,
      // Google does not keep the request
      store: false,
    },
  });
  return {
    answer,
    content: (answer.steps || [])
      .filter((/** @type {any} */ { type }) => type === 'model_output')
      .flatMap((/** @type {any} */ step) => step.content || []),
  };
}

/** @type {AiConnector} */
export const gemini = {
  maxReferencesSize: MAX_REFERENCES_SIZE,

  async createImage({ prompt, references, aspectRatio, size, isTransparent }, account, { signal }) {
    let { answer, content } = await send({
      prompt,
      pictures: references,
      model: account.model,
      responseFormat: {
        type: 'image',
        image_size: size,
        ...(aspectRatio && {
          aspect_ratio: aspectRatio,
        }),
        ...(isTransparent && {
          background: 'transparent',
          mime_type: 'image/png',
        }),
      },
    }, account, signal);
    let picture = content.findLast((/** @type {any} */ { type, data }) => type === 'image' && data);
    if (!picture) {
      throw new Error(getRefusal(answer, content));
    }
    return Buffer.from(picture.data, 'base64');
  },

  async readPicture({ prompt, picture, schema }, account) {
    let { content } = await send({
      prompt,
      pictures: [
        picture,
      ],
      model: account.textModel,
      responseFormat: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    }, account);
    let text = content.map((part) => part.text || '').join('').trim();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`Google gave no description. ${text.slice(0, 300) || 'Try again'}`);
    }
  },
};

export default gemini;
