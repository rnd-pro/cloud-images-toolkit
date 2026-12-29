import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { imageSize } from 'image-size';
import { getAiPictureId, parseAiPictureId } from '../../iso/aiPictureId.js';
import { AI_SERVICE_TYPES, AI_SERVICES, MAX_AI_PICTURES } from '../../iso/aiServices.js';
import { runLimited } from '../../iso/runLimited.js';
import { writeFileSafely } from '../files.js';
import { getErrorMessage, request as sendRequest, waitFor } from '../request.js';
import { checkAgentsAllowed, countAgentImages } from './agentLimit.js';
import { getAiConnector, getAiService } from './connectors.js';
import { getAccount, getKeyProblem } from './getKeyProblem.js';
import { readReferences } from './readReferences.js';

const DATA_FILE = 'request.json';
const REQUEST_ID_PATTERN = /^\d{8}-\d{6}-[\da-f]{6}$/;
const PICTURES_AT_ONCE = 2;
const WAIT_STEP = 300;
const PICTURE_TYPES = [
  'jpg',
  'png',
  'webp',
];

/** @returns {string} name of the folder, with the time for people */
function createRequestId() {
  let [day, time] = new Date().toISOString().replace(/\..+|[-:]/g, '').split('T');
  return `${day}-${time}-${crypto.randomBytes(3).toString('hex')}`;
}

/** @typedef {AiRequestSettings & { count: number, service: AiServiceType }} AiInput */

/**
 * @param {AiInput} input
 * @param {AiConfig} ai
 */
function checkInput({ prompt, references, aspectRatio, size, quality, count, service }, ai) {
  if (!Object.hasOwn(AI_SERVICES, service)) {
    throw new Error(`Unknown AI service: "${service}"`);
  }
  let { name, aspectRatios, sizes, qualities, maxReferences } = getAiService(ai, service);
  let isRight = typeof prompt === 'string' && prompt.trim()
    && Array.isArray(references) && references.every((id) => typeof id === 'string')
    && (!aspectRatio || aspectRatios.includes(aspectRatio))
    && sizes.includes(size)
    && (!quality || Object.hasOwn(qualities || {}, quality))
    && Number.isInteger(count) && count > 0 && count <= MAX_AI_PICTURES;
  if (!isRight) {
    throw new Error('The request for the AI service has a wrong value');
  }
  if (references.length > maxReferences) {
    throw new Error(`${name} takes no more than ${maxReferences} references`);
  }
}

/**
 * Pictures of AI services on this computer. Each request has a folder with its prompt and results,
 * so the history can be read by people and is not lost with the settings
 */
export class AiImages {

  /** @type {Map<string, AiImages>} */
  static #byFolder = new Map();

  /** The history is changed */
  static onUpdate = () => {};

  /**
   * @param {AiConfig} ai
   * @returns {AiImages} the same for all collections with this folder
   */
  static get({ folder }) {
    let fullPath = path.resolve(folder);
    if (!this.#byFolder.has(fullPath)) {
      this.#byFolder.set(fullPath, new AiImages(fullPath));
    }
    return this.#byFolder.get(fullPath);
  }

  static get isBusy() {
    return [...this.#byFolder.values()].some((images) => images.#running.size);
  }

  /** Pictures that this process waits for, by their IDs
   * @type {Map<string, AbortController>} */
  #running = new Map();

  /** @param {string} folder */
  constructor(folder) {
    this.folder = folder;
  }

  /**
   * @param {string} requestId
   * @param {string} fileName
   */
  #getPath(requestId, fileName) {
    return path.join(this.folder, requestId, fileName);
  }

  /**
   * @param {string} requestId
   * @returns {AiRequest | null}
   */
  #read(requestId) {
    try {
      return JSON.parse(fs.readFileSync(this.#getPath(requestId, DATA_FILE), 'utf8'));
    } catch {
      return null;
    }
  }

  /** @param {AiRequest} request */
  #write(request) {
    writeFileSafely(this.#getPath(request.id, DATA_FILE), `${JSON.stringify(request, null, 2)}\n`);
    AiImages.onUpdate();
  }

  /**
   * @param {string} id
   * @returns {{ request: AiRequest, picture: AiPicture } | null}
   */
  #find(id) {
    let { requestId, number } = parseAiPictureId(id) || {};
    let request = requestId ? this.#read(requestId) : null;
    let picture = request?.pictures.find((item) => item.number === number);
    return picture ? {
      request,
      picture,
    } : null;
  }

  /**
   * @param {string} id
   * @param {Partial<AiPicture>} changes
   */
  #change(id, changes) {
    let { request, picture } = this.#find(id) || {};
    if (request) {
      Object.assign(picture, changes);
      this.#write(request);
    }
  }

  /** @returns {AiRequest[]} new ones first */
  list() {
    let names = fs.existsSync(this.folder) ? fs.readdirSync(this.folder) : [];
    return names.filter((name) => REQUEST_ID_PATTERN.test(name))
      .map((name) => this.#read(name))
      .filter(Boolean)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((request) => ({
        ...request,
        pictures: request.pictures.map((picture) => {
          let isLost = picture.state === 'running' && !this.#running.has(getAiPictureId(request.id, picture.number));
          return isLost ? {
            ...picture,
            state: 'failed',
            error: 'CIT was stopped before the picture was ready',
          } : picture;
        }),
      }));
  }

  /**
   * @param {string} requestId
   * @param {number} timeout - ms to wait for the pictures that are not ready
   * @returns {Promise<AiRequest>}
   */
  async read(requestId, timeout) {
    let end = Date.now() + timeout;
    for (;;) {
      let request = this.list().find(({ id }) => id === requestId);
      if (!request) {
        throw new Error(`There is no request with this ID: ${requestId}`);
      }
      if (Date.now() >= end || request.pictures.every(({ state }) => state !== 'running')) {
        return request;
      }
      await waitFor(WAIT_STEP);
    }
  }

  /**
   * @param {string} id
   * @returns {{ bytes: Buffer<ArrayBuffer>, type: string } | null}
   */
  readPicture(id) {
    let { request, picture } = this.#find(id) || {};
    if (!PICTURE_TYPES.includes(picture?.type)) {
      return null;
    }
    let filePath = this.#getPath(request.id, `${picture.number}.${picture.type}`);
    return fs.existsSync(filePath) ? {
      bytes: fs.readFileSync(filePath),
      type: picture.type,
    } : null;
  }

  /**
   * The answer comes at once, the pictures come later one by one
   * @param {Omit<AiInput, 'service'> & { service?: AiServiceType }} input - without a service the main one is used
   * @param {Collection} collection
   * @param {boolean} [isAgent]
   * @returns {string} ID of the request
   */
  start({ count, ...input }, collection, isAgent = false) {
    let { ai } = collection.cfg;
    let { service = ai.service } = input;
    checkInput({
      ...input,
      service,
      count,
    }, ai);
    let account = getAccount(ai, service);
    if (isAgent) {
      checkAgentsAllowed(collection.cfg);
      countAgentImages(ai, count);
    }
    let { prompt, references, aspectRatio, size, quality, isTransparent } = input;
    /** @type {AiRequest} */
    let request = {
      id: createRequestId(),
      date: new Date().toISOString(),
      service,
      model: account.model || getAiService(ai, service).name,
      prompt: prompt.trim(),
      references,
      aspectRatio: aspectRatio || undefined,
      size,
      quality: quality || getAiService(ai, service).defaultQuality || undefined,
      isTransparent: isTransparent === true || undefined,
      isAgent: isAgent || undefined,
      pictures: Array.from({
        length: count,
      }, (_, i) => ({
        number: i + 1,
        state: 'running',
      })),
    };
    let ids = request.pictures.map(({ number }) => getAiPictureId(request.id, number));
    ids.forEach((id) => this.#running.set(id, new AbortController()));
    try {
      this.#write(request);
    } catch (error) {
      ids.forEach((id) => this.#running.delete(id));
      throw error;
    }
    this.#createPictures(ids, request, collection, account);
    return request.id;
  }

  /**
   * @param {string[]} ids
   * @param {AiRequest} request
   * @param {Collection} collection
   * @param {AiAccount} account
   */
  async #createPictures(ids, { service, prompt, references, aspectRatio, size, quality, isTransparent }, collection, account) {
    let connector = getAiConnector(collection.cfg.ai, service);
    let files = readReferences(references, collection, this, connector.maxReferencesSize);
    await runLimited(ids, PICTURES_AT_ONCE, async (id) => {
      try {
        let referenceFiles = await files;
        let signal = this.#running.get(id)?.signal;
        if (!signal) {
          return;
        }
        let bytes = await connector.createImage({
          prompt,
          references: referenceFiles,
          aspectRatio,
          size,
          quality,
          isTransparent,
        }, account, {
          request: sendRequest,
          signal,
        });
        this.#save(id, bytes);
      } catch (error) {
        this.#fail(id, getErrorMessage(error));
      }
    });
  }

  /**
   * @param {string} id
   * @param {Uint8Array} bytes
   */
  #save(id, bytes) {
    if (!this.#running.has(id)) {
      return;
    }
    let { width, height, type } = imageSize(new Uint8Array(bytes));
    if (!PICTURE_TYPES.includes(type)) {
      throw new Error(`The service made a file of the unknown type "${type}"`);
    }
    let { requestId, number } = parseAiPictureId(id);
    writeFileSafely(this.#getPath(requestId, `${number}.${type}`), bytes);
    this.#running.delete(id);
    this.#change(id, {
      state: undefined,
      type,
      width,
      height,
    });
  }

  /**
   * @param {string} id
   * @param {string} error
   */
  #fail(id, error) {
    if (this.#running.delete(id)) {
      this.#change(id, {
        state: 'failed',
        error,
      });
    }
  }

  /** @param {string[]} ids */
  stop(ids) {
    ids.forEach((id) => {
      let controller = this.#running.get(id);
      this.#fail(id, 'Stopped');
      controller?.abort();
    });
  }

  /**
   * The prompt is deleted with the last picture of the request
   * @param {string[]} ids
   */
  delete(ids) {
    ids.forEach((id) => {
      let { request, picture } = this.#find(id) || {};
      if (!request) {
        return;
      }
      let controller = this.#running.get(id);
      this.#running.delete(id);
      controller?.abort();
      let removeFile = (/** @type {string} */ name) => fs.rmSync(this.#getPath(request.id, name), {
        force: true,
      });
      if (PICTURE_TYPES.includes(picture.type)) {
        removeFile(`${picture.number}.${picture.type}`);
      }
      request.pictures = request.pictures.filter((item) => item !== picture);
      if (request.pictures.length) {
        this.#write(request);
        return;
      }
      removeFile(DATA_FILE);
      // The user can have own files there
      let requestFolder = path.join(this.folder, request.id);
      if (!fs.readdirSync(requestFolder).length) {
        fs.rmdirSync(requestFolder);
      }
      AiImages.onUpdate();
    });
  }

  /**
   * @param {string} id
   * @param {string} imgPath - of the new image in the collection
   */
  markSaved(id, imgPath) {
    this.#change(id, {
      savedAs: imgPath,
    });
  }
}

/**
 * @param {CITConfig} cfg
 * @returns {AiData}
 */
export function getAiData({ ai }) {
  if (!ai) {
    return {
      services: [],
      requests: [],
    };
  }
  let names = new Set([
    ai.service,
    ...AI_SERVICE_TYPES,
  ]);
  return {
    services: [...names].map((service) => {
      let { name, aspectRatios, sizes, defaultSize, qualities, defaultQuality, maxReferences, prices } = getAiService(ai, service);
      return {
        service,
        name,
        model: ai[service].model,
        error: getKeyProblem(ai, service),
        aspectRatios,
        sizes,
        defaultSize,
        qualities,
        defaultQuality,
        maxReferences,
        prices,
      };
    }),
    requests: AiImages.get(ai).list(),
  };
}

export default AiImages;
