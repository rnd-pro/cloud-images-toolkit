import { getAiPictureId } from '../iso/aiPictureId.js';
import { AUTO_SIZE } from '../iso/aiServices.js';
import { getCountText } from '../iso/getCountText.js';
import { formatSize } from './getFacts.js';

/** @typedef {{ id: string, request: AiRequest, picture: AiPicture }} AiItem */

/**
 * One request with its results, the grid takes the pictures from here
 * @typedef {Object} AiGroup
 * @property {string} id
 * @property {string} prompt
 * @property {string} info
 * @property {string} error
 * @property {boolean} isRunning
 * @property {import('./getGridItems.js').GridItem[]} gridItems
 */

const MAX_NAME_WORDS = 5;

let dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** @param {string} date */
export let formatTime = (date) => dateFormat.format(new Date(date));

/**
 * @param {AiRequest[]} requests
 * @returns {Record<string, AiItem>} by the IDs of the pictures
 */
export function getAiItems(requests) {
  return Object.fromEntries(requests.flatMap((request) => request.pictures.map((picture) => {
    let id = getAiPictureId(request.id, picture.number);
    return [id, {
      id,
      request,
      picture,
    }];
  })));
}

/** @param {AiItem} item */
export let isReady = ({ picture }) => !picture.state;

/**
 * Images of the collection that a picture is made from, also through other AI pictures
 * @param {AiItem} item
 * @param {Record<string, AiItem>} items
 * @returns {string[]}
 */
export function getOriginals({ request }, items) {
  return [...new Set(request.references.flatMap((id) => Object.hasOwn(items, id) ? getOriginals(items[id], items) : [id]))];
}

/** @param {AiRequest} request */
let isRunning = ({ pictures }) => pictures.some(({ state }) => state === 'running');

/**
 * @param {AiRequest} request
 * @param {AiServiceData | undefined} service
 * @param {boolean} hasServiceName
 */
function getRequestInfo({ date, aspectRatio, size, quality, isTransparent, references, isAgent }, service, hasServiceName) {
  let { name, qualities } = service || {};
  return [
    formatTime(date),
    hasServiceName && name,
    aspectRatio,
    size !== AUTO_SIZE && size,
    quality && `${qualities?.[quality] || quality} quality`.toLowerCase(),
    isTransparent && 'transparent',
    references.length && getCountText(references.length, 'reference'),
    isAgent && 'by an AI agent',
  ].filter(Boolean).join(', ');
}

/** @param {AiPicture} picture */
let getErrorText = ({ error }) => error || 'The picture is not made';

/**
 * @param {AiPicture} picture
 * @param {(imgPath: string) => boolean} isInCollection
 * @returns {Partial<import('./getGridItems.js').GridItem> & { name: string }}
 */
function getTile(picture, isInCollection) {
  let { state, savedAs, type } = picture;
  if (state) {
    return {
      name: state === 'running' ? 'In progress' : 'Not made',
      hint: state === 'running' ? '' : getErrorText(picture),
      pictures: [],
      state,
    };
  }
  let isSaved = Boolean(savedAs) && isInCollection(savedAs);
  return {
    name: isSaved ? savedAs.split('/').pop() : formatSize(picture),
    count: isSaved ? '' : type.toUpperCase(),
    hint: isSaved ? `Saved as ${savedAs}` : '',
    icon: isSaved ? 'check' : '',
  };
}

/**
 * @param {AiData} data
 * @param {string} query - words from the prompt
 * @param {(imgPath: string) => boolean} isInCollection
 * @returns {AiGroup[]}
 */
export function getAiGroups({ requests, services }, query, isInCollection) {
  let words = query.toLowerCase().split(/\s+/).filter(Boolean);
  let hasServiceNames = new Set(requests.map(({ service }) => service)).size > 1;
  return requests.filter(({ prompt }) => words.every((word) => prompt.toLowerCase().includes(word))).map((request) => ({
    id: request.id,
    prompt: request.prompt,
    info: getRequestInfo(request, services.find(({ service }) => service === request.service), hasServiceNames),
    error: [...new Set(request.pictures.filter(({ state }) => state === 'failed').map(getErrorText))].join('. '),
    isRunning: isRunning(request),
    gridItems: request.pictures.map((picture) => {
      let id = getAiPictureId(request.id, picture.number);
      return {
        id,
        isFolder: false,
        content: [id],
        newPaths: [],
        ...getTile(picture, isInCollection),
      };
    }),
  }));
}

/**
 * @param {AiData} old
 * @param {AiData} data
 * @returns {string} what has become ready since the old data, for the other tabs
 */
export function getFinishedText(old, data) {
  let waiting = new Set(old.requests.filter(isRunning).map(({ id }) => id));
  let pictures = data.requests.filter((request) => waiting.has(request.id) && !isRunning(request)).flatMap((request) => request.pictures);
  let failed = pictures.filter(({ state }) => state);
  if (failed.length) {
    return `🔴 AI pictures that are not made: ${failed.length}. ${getErrorText(failed[0])}`;
  }
  return pictures.length ? `AI Tools: ${getCountText(pictures.length, 'new picture')}.` : '';
}

/** @param {AiData} data */
export let getReadyServices = ({ services }) => services.filter(({ error }) => !error);

/**
 * The settings of the last request that fit the services of this collection
 * @param {AiData} data
 * @param {Partial<AiRequestSettings> & { service?: string, count?: number }} settings
 */
export function getUsedSettings(data, { service, aspectRatio, size, quality, count, isTransparent }) {
  let ready = getReadyServices(data);
  let used = ready.find((item) => item.service === service) || ready[0] || data.services[0];
  let { aspectRatios, sizes, defaultSize, qualities, defaultQuality } = used;
  return {
    service: used.service,
    aspectRatio: aspectRatios.includes(aspectRatio) ? aspectRatio : '',
    size: sizes.includes(size) ? size : defaultSize,
    quality: Object.hasOwn(qualities || {}, quality) ? quality : defaultQuality,
    count,
    isTransparent,
  };
}

/**
 * @param {AiData} data
 * @param {ReturnType<typeof getUsedSettings>} settings
 * @returns {string}
 */
export function getPriceText({ services }, { service, size, quality, count }) {
  let { model, prices } = services.find((item) => item.service === service);
  let bySize = prices[model]?.[size];
  let price = typeof bySize === 'object' ? bySize[quality] : bySize;
  return price ? `about $${(price * count).toFixed(2)}` : 'The price is not known';
}

/**
 * @param {string} prompt
 * @returns {string} for a file, such as `red-chair-in-a-garden`
 */
export function getNameFromPrompt(prompt) {
  return prompt.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, MAX_NAME_WORDS).join('-').slice(0, 60) || 'picture';
}
