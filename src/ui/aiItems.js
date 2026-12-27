import { getAiPictureId } from '../iso/aiPictureId.js';
import { AI_SERVICES } from '../iso/aiServices.js';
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

/** @param {AiRequest} request */
function getRequestInfo({ date, aspectRatio, size, isTransparent, references, isAgent }) {
  return [
    formatTime(date),
    aspectRatio,
    size,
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
 * @param {AiRequest[]} requests
 * @param {string} query - words from the prompt
 * @param {(imgPath: string) => boolean} isInCollection
 * @returns {AiGroup[]}
 */
export function getAiGroups(requests, query, isInCollection) {
  let words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return requests.filter(({ prompt }) => words.every((word) => prompt.toLowerCase().includes(word))).map((request) => ({
    id: request.id,
    prompt: request.prompt,
    info: getRequestInfo(request),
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

/**
 * @param {AiData} data
 * @param {string} size
 * @param {number} count
 * @returns {string} empty for a model with an unknown price
 */
export function getPriceText({ service, model }, size, count) {
  let price = AI_SERVICES[service]?.prices[model]?.[size];
  return price ? `about $${(price * count).toFixed(2)}` : '';
}

/**
 * @param {string} prompt
 * @returns {string} for a file, such as `red-chair-in-a-garden`
 */
export function getNameFromPrompt(prompt) {
  return prompt.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, MAX_NAME_WORDS).join('-').slice(0, 60) || 'picture';
}
