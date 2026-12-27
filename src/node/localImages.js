import fs from 'fs';
import { AiImages } from './ai/AiImages.js';
import { isVideoId } from '../iso/collectionId.js';
import { isSubtitlePath } from '../iso/subtitleFiles.js';
import { getCollection } from './CFG.js';
import FolderSync from './FolderSync.js';
import { sendVideoFile } from './sendVideoFile.js';
import { readVersion, saveNewVersion } from './versionActions.js';

const URL_PATTERN = /^\/local-images\/(\d+(?:-video)?)$/;
const AI_URL_PATTERN = /^\/ai-images\/(\d+)$/;

const IMAGE_FORMATS = {
  jpg: 'jpeg',
  svg: 'svg+xml',
};

/**
 * @typedef {Object} LocalImageRequest
 * @property {string} imgPath
 * @property {CollectionId} collectionIndex
 * @property {URLSearchParams} params
 */

/**
 * @param {LocalImageRequest} request
 * @param {Uint8Array<ArrayBuffer>} imgBytes
 * @returns {Promise<object | undefined>} answer for the dashboard
 */
async function saveImage({ imgPath, collectionIndex, params }, imgBytes) {
  let isReplacing = params.has('replace');
  let edits = params.get('edits');
  if (edits || params.has('new-version')) {
    return saveNewVersion(getCollection(collectionIndex), {
      imgPath,
      imgBytes,
      edits: edits ? JSON.parse(edits) : undefined,
      isReplacing,
    });
  }
  FolderSync.saveFile(imgPath, imgBytes, {
    collectionIndex,
    isReplacing,
  });
}

/**
 * @param {LocalImageRequest} request
 * @param {import('http').IncomingMessage} req
 */
async function saveVideoFile({ imgPath, collectionIndex, params }, req) {
  let options = {
    collectionIndex,
    isReplacing: params.has('replace'),
  };
  if (isSubtitlePath(imgPath)) {
    FolderSync.saveSubtitles(imgPath, Buffer.concat(await Array.fromAsync(req)), options);
  } else {
    await FolderSync.saveVideo(imgPath, req, options);
  }
}

/**
 * @param {LocalImageRequest} request
 * @returns {Promise<Uint8Array | null>}
 */
async function readImage({ imgPath, collectionIndex, params }) {
  if (params.has('version')) {
    return readVersion(getCollection(collectionIndex), {
      imgPath,
      cdnId: params.get('version'),
    });
  }
  let filePath = FolderSync.findFile(imgPath, collectionIndex);
  return filePath ? fs.readFileSync(filePath) : null;
}

/**
 * @param {import('http').ServerResponse} res
 * @param {string} type - extension of the file
 * @param {Uint8Array} content
 * @param {string} [cacheControl]
 */
function sendImage(res, type, content, cacheControl = 'no-cache') {
  res.writeHead(200, {
    'Content-Type': `image/${IMAGE_FORMATS[type] || type}`,
    'Cache-Control': cacheControl,
    // An SVG file can have scripts, and other websites must not use the files
    'Content-Security-Policy': "sandbox; default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'",
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(content);
}

/**
 * Results of the AI tools: `/ai-images/<collection>?path=<ID of the picture>`
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @returns {boolean} false if the request is for something else
 */
export function handleAiImage(req, res) {
  let { pathname, searchParams } = new URL(req.url, 'http://localhost');
  let [, collectionIndex] = pathname.match(AI_URL_PATTERN) || [];
  if (!collectionIndex || req.method !== 'GET') {
    return false;
  }
  let { ai } = getCollection(collectionIndex).cfg;
  let picture = ai && AiImages.get(ai).readPicture(searchParams.get('path'));
  if (picture) {
    // A picture never changes
    sendImage(res, picture.type, picture.bytes, 'private, max-age=31536000, immutable');
  }
  return Boolean(picture);
}

/**
 * Files of the image folder: `/local-images/<collection>?path=<image path>`.
 * The dashboard shows images before they are uploaded, plays videos with their subtitles and saves new files here. With `version=<CDN ID>`
 * it gets the original file of a version, and with `edits=<JSON>` an edited image is saved as a new version.
 * `new-version=1` does it with another picture
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @returns {Promise<boolean>} false if the request is for something else
 */
export async function handleLocalImage(req, res) {
  let { pathname, searchParams } = new URL(req.url, 'http://localhost');
  let [, collectionIndex] = pathname.match(URL_PATTERN) || [];
  let imgPath = searchParams.get('path');
  if (!collectionIndex || !imgPath || !['GET', 'PUT'].includes(req.method)) {
    return false;
  }

  let request = {
    imgPath,
    collectionIndex,
    params: searchParams,
  };
  /** @type {Uint8Array | null} */
  let content;
  try {
    if (req.method === 'PUT') {
      let answer = isVideoId(collectionIndex) ? await saveVideoFile(request, req) : await saveImage(request, Buffer.concat(await Array.fromAsync(req)));
      res.writeHead(answer ? 200 : 204, answer && {
        'Content-Type': 'application/json',
      });
      res.end(answer && JSON.stringify(answer));
      return true;
    }
    if (isVideoId(collectionIndex)) {
      let filePath = FolderSync.findFile(imgPath, collectionIndex);
      if (filePath) {
        await sendVideoFile(req, res, filePath);
      }
      return Boolean(filePath);
    }
    content = await readImage(request);
  } catch (error) {
    console.error(`🔴 The file is not ${req.method === 'PUT' ? 'saved' : 'available'}:`, error.message);
    res.writeHead(400, {
      'Content-Type': 'text/plain; charset=utf-8',
    });
    res.end(error.message);
    return true;
  }

  if (!content) {
    return false;
  }
  sendImage(res, imgPath.split('.').pop().toLowerCase(), content);
  return true;
}

export default handleLocalImage;
