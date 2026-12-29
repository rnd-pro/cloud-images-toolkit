import path from 'path';
import { getAiPictureId, parseAiPictureId } from '../../iso/aiPictureId.js';
import { MAX_AI_PICTURES } from '../../iso/aiServices.js';
import { checkAgentsAllowed, getImagesLeft } from '../ai/agentLimit.js';
import { AiImages } from '../ai/AiImages.js';
import { getAiService } from '../ai/connectors.js';
import { configs, getCollection } from '../CFG.js';
import { getErrorMessage } from '../request.js';
import { runChange } from './changes.js';
import { createCollectionSchema, getImagesByPath } from './collectionInput.js';
import { getPictureContent } from './getPreview.js';

/** Many agents stop a call after a minute */
const WAITING_LIMIT = 45000;
const MAX_REQUESTS = 20;

/** The user has allowed it at least for one collection */
export const HAS_AI = configs.some(({ ai }) => ai?.allowAgents);

const SERVICES = configs.filter(({ ai }) => ai?.allowAgents).map(({ ai }) => getAiService(ai, ai.service));

/** @param {'aspectRatios' | 'sizes'} name */
let getValues = (name) => [...new Set(SERVICES.flatMap((service) => service[name]))];

/**
 * @param {number} [collection]
 * @returns {AiConfig}
 */
function getAi(collection) {
  let { cfg } = getCollection(collection);
  checkAgentsAllowed(cfg);
  return cfg.ai;
}

/** @param {AiRequest} request */
let getRequestInfo = ({ id, date, prompt, references, aspectRatio, size, isTransparent, isAgent, pictures }) => ({
  request: id,
  date,
  prompt,
  references,
  aspectRatio,
  size,
  isTransparent,
  madeBy: isAgent ? 'agent' : 'user',
  pictures: pictures.map(({ number, state, error, width, height, savedAs }) => ({
    picture: getAiPictureId(id, number),
    state: state || 'ready',
    error,
    width,
    height,
    savedAs,
  })),
});

/**
 * @param {AiRequest} request
 * @param {AiConfig} ai
 * @returns {McpContent[]}
 */
function getRequestContent(request, ai) {
  let images = AiImages.get(ai);
  let isRunning = request.pictures.some(({ state }) => state === 'running');
  return [
    {
      type: 'text',
      text: JSON.stringify({
        ...getRequestInfo(request),
        imagesLeftToday: getImagesLeft(ai),
        note: isRunning ? 'Some pictures are not ready. Call cit_ai_images with this request again, do not make them twice.' : undefined,
      }),
    },
    ...request.pictures.filter(({ state }) => !state).flatMap(({ number, type }) => {
      let id = getAiPictureId(request.id, number);
      let file = path.join(ai.folder, request.id, `${number}.${type}`);
      /** @type {McpContent[]} */
      let preview = [];
      let previewError;
      try {
        preview.push(getPictureContent(images.readPicture(id), 'Open the file with your own tools.'));
      } catch (error) {
        previewError = getErrorMessage(error);
      }
      return [
        /** @type {McpContent} */ ({
          type: 'text',
          text: JSON.stringify({
            picture: id,
            file,
            previewError,
          }),
        }),
        ...preview,
      ];
    }),
  ];
}

/**
 * @param {number | undefined} collection
 * @param {string} requestId
 * @returns {Promise<McpContent[]>}
 */
async function readRequest(collection, requestId) {
  return getRequestContent(await runChange('AI_READ', {
    collectionIndex: collection,
    requestId,
    timeout: WAITING_LIMIT,
  }), getAi(collection));
}

/** They are registered only if the user turned them on at least for one collection
 * @type {Record<string, McpTool>} */
export const AI_TOOLS = {
  cit_make_images: {
    description: `Make new pictures with the AI service of the user, from a text and from images of the collection. The user pays for each picture, also for failed ones, and has set a limit per day. Use it only if the user asked for a new or changed picture, and make as few as possible. The prompt and the references are sent to the AI service.
The pictures stay on the computer of the user, nothing is uploaded: look at them, and save the chosen one with cit_save_ai_image. To change an image, give it as the reference and describe only the change. The image itself is not changed.`,
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      prompt: {
        type: 'string',
        minLength: 1,
        description: 'What the picture should show, or what should be changed in the references.',
      },
      references: {
        type: 'array',
        items: {
          type: 'string',
        },
        maxItems: Math.max(...SERVICES.map(({ maxReferences }) => maxReferences), 1),
        description: 'Paths from cit_find_images, or IDs of pictures from this tool.',
      },
      aspectRatio: {
        type: 'string',
        enum: getValues('aspectRatios'),
        description: 'Without it the service chooses, usually the one of the references.',
      },
      size: {
        type: 'string',
        enum: getValues('sizes'),
        description: 'Larger pictures cost more. Default: the first one that the service of the collection has.',
      },
      count: {
        type: 'integer',
        minimum: 1,
        maximum: MAX_AI_PICTURES,
        description: 'Variants of the picture. Default: 1.',
      },
      isTransparent: {
        type: 'boolean',
        description: 'Transparent background.',
      },
    }, ['prompt']),
    run: async ({ collection, prompt, references = [], aspectRatio, size, count = 1, isTransparent }) => {
      let ai = getAi(collection);
      getImagesByPath(references.filter((/** @type {string} */ id) => !parseAiPictureId(id)), collection);
      let requestId = await runChange('AI_START', {
        collectionIndex: collection,
        isAgent: true,
        request: {
          prompt,
          references,
          aspectRatio,
          size: size || getAiService(ai, ai.service).defaultSize,
          count,
          isTransparent,
        },
      });
      return readRequest(collection, requestId);
    },
  },

  cit_ai_images: {
    description: `Look at the pictures of a request to the AI service. If they are not ready, it waits for them, up to ${WAITING_LIMIT / 1000} seconds. Without "request" it lists the last ${MAX_REQUESTS} requests, also the ones of the user, with their prompts.`,
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      request: {
        type: 'string',
        description: 'ID from cit_make_images or from the list.',
      },
    }),
    run: async ({ collection, request }) => {
      let ai = getAi(collection);
      if (request) {
        return readRequest(collection, request);
      }
      let { requests } = await runChange('AI_READ', {
        collectionIndex: collection,
      });
      return {
        imagesLeftToday: getImagesLeft(ai),
        total: requests.length,
        requests: requests.slice(0, MAX_REQUESTS).map(getRequestInfo),
      };
    },
  },

  cit_save_ai_image: {
    description: 'Save a picture of the AI service as a new image of the collection and upload it to the CDN, together with the other new files of the image folder. An uploaded image is public on the internet. An existing image is never replaced: only the user can make a new version of it from the picture, in the dashboard. After that describe the image with cit_edit_images.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      picture: {
        type: 'string',
        description: 'ID of a ready picture, such as "ai:<request>/1".',
      },
      path: {
        type: 'string',
        description: 'New path in the image folder without the extension, such as "team/office". Follow the existing structure.',
      },
    }, ['picture', 'path']),
    run: async ({ collection, picture, path: name }) => ({
      picture,
      path: await runChange('AI_SAVE', {
        collectionIndex: collection,
        id: picture,
        name,
      }),
    }),
  },
};

export default AI_TOOLS;
