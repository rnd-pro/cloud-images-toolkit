import { AUTO_SIZE } from '../../iso/aiServices.js';
import { getDataUrl, getPixelSize } from './openai.js';
import { postToAi } from './postToAi.js';

/** The limits of the services are not known, this one fits most of them */
const MAX_REFERENCES_SIZE = 14 * 1024 * 1024;

/** @param {AiAccount} account */
let getHost = ({ apiUrl }) => new URL(apiUrl).hostname;

/**
 * Many models of different companies: it takes sizes by their names, and references together with the prompt
 * @param {AiAccount} account
 */
let isOpenRouter = (account) => /(^|\.)openrouter\.ai$/.test(getHost(account));

/**
 * @param {string} path
 * @param {object | FormData} body
 * @param {AiAccount} account
 * @param {AbortSignal} [signal]
 */
let send = (path, body, account, signal) => postToAi(`${account.apiUrl.replace(/\/+$/, '')}/${path}`, {
  owner: getHost(account),
  keyStatuses: [
    401,
  ],
  signal,
  headers: account.apiKey ? {
    Authorization: `Bearer ${account.apiKey}`,
  } : {},
  body,
});

/**
 * @param {Record<string, string>} fields
 * @param {AiFile[]} references
 */
function createForm(fields, references) {
  let form = new FormData();
  Object.entries(fields).forEach(([name, value]) => form.append(name, value));
  references.forEach(({ bytes, mimeType }, i) => {
    let file = new File([new Uint8Array(bytes)], `${i + 1}.${mimeType.split('/')[1]}`, {
      type: mimeType,
    });
    form.append(references.length > 1 ? 'image[]' : 'image', file);
  });
  return form;
}

/**
 * The API that most services have taken over from OpenAI. Only the values that the user has chosen are sent,
 * because models refuse the ones that they do not know
 * @type {AiConnector}
 */
export const customAi = {
  maxReferencesSize: MAX_REFERENCES_SIZE,

  async createImage({ prompt, references, aspectRatio, size, quality, isTransparent }, account, { request, signal }) {
    let hasSize = size !== AUTO_SIZE;
    let fields = {
      model: account.model,
      prompt,
      ...(quality && {
        quality,
      }),
      ...(isTransparent && {
        background: 'transparent',
        output_format: 'png',
      }),
    };
    let pixelSize = (hasSize || aspectRatio) && {
      size: getPixelSize(hasSize ? size : '1K', aspectRatio, references),
    };
    let answer;
    if (isOpenRouter(account)) {
      answer = await send('images', {
        ...fields,
        ...(hasSize && {
          size,
        }),
        ...(aspectRatio && {
          aspect_ratio: aspectRatio,
        }),
        ...(references.length && {
          input_references: references.map((picture) => ({
            type: 'image_url',
            image_url: {
              url: getDataUrl(picture),
            },
          })),
        }),
      }, account, signal);
    } else if (references.length) {
      answer = await send('images/edits', createForm({
        ...fields,
        ...pixelSize,
      }, references), account, signal);
    } else {
      answer = await send('images/generations', {
        ...fields,
        ...pixelSize,
      }, account, signal);
    }
    let { b64_json: data, url } = answer.data?.[0] || {};
    if (data) {
      return Buffer.from(data, 'base64');
    }
    if (!url) {
      throw new Error(`${getHost(account)} made no picture. Change the prompt and try again`);
    }
    // The file can be on another server, so it does not get the key
    let response = await request(url, {
      signal,
    });
    return new Uint8Array(await response.arrayBuffer());
  },

  async readPicture({ prompt, picture, schema }, account) {
    let { choices } = await send('chat/completions', {
      model: account.textModel,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt,
            },
            {
              type: 'image_url',
              image_url: {
                url: getDataUrl(picture),
              },
            },
          ],
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'answer',
          strict: true,
          schema: {
            ...schema,
            additionalProperties: false,
          },
        },
      },
      // Without it a model can get the request without the schema
      ...(isOpenRouter(account) && {
        provider: {
          require_parameters: true,
        },
      }),
    }, account);
    let { content, refusal } = choices?.[0]?.message || {};
    let text = String(content || '');
    try {
      // Some models put the JSON in a block of Markdown
      return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    } catch {
      throw new Error(`${getHost(account)} gave no description. ${refusal || text.slice(0, 300) || 'Try again'}`);
    }
  },
};

export default customAi;
