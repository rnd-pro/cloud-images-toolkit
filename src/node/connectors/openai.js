import { imageSize } from 'image-size';
import { postToAi } from './postToAi.js';

const API_URL = 'https://api.openai.com';

/** One picture can have 20 MB of base64 text, which is larger than the picture by a third */
const MAX_REFERENCES_SIZE = 14 * 1024 * 1024;

/** @type {Record<string, number>} */
const PIXELS = {
  '1K': 1024 * 1024,
  '2K': 2048 * 2048,
  '4K': 3840 * 2160,
};
const MAX_SIDE = 3840;
const SIDE_STEP = 16;

/** The service takes 3:1, the rounding of the sides needs a reserve */
const MAX_RATIO = 2.9;

/** @param {number} side */
let roundSide = (side) => Math.floor((side + .01) / SIDE_STEP) * SIDE_STEP;

/**
 * @param {string} size
 * @param {string | undefined} aspectRatio
 * @param {{ bytes: Uint8Array }[]} references - without a ratio the picture gets the one of the first reference
 * @returns {string} such as `1024x1024`
 */
export function getPixelSize(size, aspectRatio, [reference]) {
  let [width, height] = aspectRatio ? aspectRatio.split(':').map(Number) : [1, 1];
  if (!aspectRatio && reference) {
    ({ width, height } = imageSize(reference.bytes));
  }
  let ratio = Math.min(Math.max(width, height) / Math.min(width, height), MAX_RATIO);
  let long = roundSide(Math.min(Math.sqrt(PIXELS[size] * ratio), MAX_SIDE));
  let short = roundSide(long / ratio);
  return width < height ? `${short}x${long}` : `${long}x${short}`;
}

/** @param {{ bytes: Uint8Array, mimeType: string }} picture */
let getDataUrl = ({ bytes, mimeType }) => `data:${mimeType};base64,${Buffer.from(bytes).toString('base64')}`;

/**
 * @param {string} path
 * @param {object} body
 * @param {AiAccount} account
 * @param {AbortSignal} [signal]
 */
let send = (path, body, { apiUrl = API_URL, apiKey }, signal) => postToAi(`${apiUrl}/v1/${path}`, {
  owner: 'OpenAI',
  keyStatuses: [
    401,
  ],
  signal,
  headers: {
    Authorization: `Bearer ${apiKey}`,
  },
  body,
});

/** @type {AiConnector} */
export const openai = {
  maxReferencesSize: MAX_REFERENCES_SIZE,

  async createImage({ prompt, references, aspectRatio, size, quality, isTransparent }, account, signal) {
    let input = {
      model: account.model,
      prompt,
      size: getPixelSize(size, aspectRatio, references),
      quality,
      ...(isTransparent ? {
        background: 'transparent',
        output_format: 'png',
      } : {
        output_format: 'jpeg',
        output_compression: 95,
      }),
    };
    let answer;
    try {
      answer = references.length ? await send('images/edits', {
        ...input,
        images: references.map((picture) => ({
          image_url: getDataUrl(picture),
        })),
        // OpenAI does not keep the request
        store: false,
      }, account, signal) : await send('images/generations', input, account, signal);
    } catch (error) {
      throw error.code === 'moderation_blocked' ? new Error(`OpenAI made no picture. ${error.message}`) : error;
    }
    let data = answer.data?.[0]?.b64_json;
    if (!data) {
      throw new Error('OpenAI made no picture. Change the prompt and try again');
    }
    return Buffer.from(data, 'base64');
  },

  async readPicture({ prompt, picture, schema }, account) {
    let { output = [] } = await send('responses', {
      model: account.textModel,
      store: false,
      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: prompt,
            },
            {
              type: 'input_image',
              image_url: getDataUrl(picture),
            },
          ],
        },
      ],
      text: {
        format: {
          type: 'json_schema',
          name: 'answer',
          strict: true,
          schema: {
            ...schema,
            additionalProperties: false,
          },
        },
      },
    }, account);
    /** @type {any[]} */
    let content = output.filter((/** @type {any} */ { type }) => type === 'message').flatMap((/** @type {any} */ message) => message.content || []);
    let text = content.filter(({ type }) => type === 'output_text').map((part) => part.text).join('');
    try {
      return JSON.parse(text);
    } catch {
      let refusal = content.find(({ type }) => type === 'refusal')?.refusal;
      throw new Error(`OpenAI gave no description. ${refusal || text.slice(0, 300) || 'Try again'}`);
    }
  },
};

export default openai;
