import crypto from 'crypto';
import { runLimited } from '../../iso/runLimited.js';
import { VIDEO_SERVICES } from '../../iso/videoServices.js';
import { ConfigError } from '../ConfigError.js';
import { readKey } from '../readKey.js';
import { getErrorMessage } from '../request.js';
import { toWebVtt } from './toWebVtt.js';
import { TUS_PARTS, uploadInParts } from './uploadInParts.js';

const { name: SERVICE } = VIDEO_SERVICES.bunny;
const API_URL = 'https://video.bunnycdn.com';
const PLAYER_URL = 'https://player.mediadelivery.net';

/** Videos in one answer */
const PAGE_SIZE = 100;
const REQUESTS_LIMIT = 4;

/** The service makes files for the usual video tag only up to this height */
const MAX_FILE_HEIGHT = 720;

/** Enough for a large video and a slow connection, in milliseconds */
const UPLOAD_LIMIT = 24 * 60 * 60 * 1000;

/** Everything except for the statuses that `request` repeats after a pause */
const ANSWERED_STATUSES = [400, 401, 403, 404, 409, 413, 415, 422];

const PART_STATUSES = [401, 404, 409, 410, 423, 500, 502, 503, 504];

const REFUSED_STATUSES = [400, 413, 415, 422];

/** Numbers of the API, the other ones mean that the video is not ready yet */
const READY_STATUSES = [4, 8];
const FAILED_STATUSES = [5, 6];

const ERROR_LEVEL = 3;

/**
 * The work can not go on without the user
 * @param {string} message
 */
let createKeyError = (message) => Object.assign(new Error(message), {
  isFinal: true,
  isKeyError: true,
});

/** @param {CITConfig} cfg */
function getKey(cfg) {
  let key = readKey(cfg);
  if (!key) {
    throw createKeyError(`Save the API key of the video library as ${cfg.apiKeyPath}. It is in the settings of the library on bunny.net, in the section API`);
  }
  return key;
}

/**
 * @param {Response} response
 * @param {CITConfig} cfg
 * @returns {Promise<Error>}
 */
async function getError(response, { video }) {
  let text = await response.text();
  if (response.status === 401 || response.status === 403) {
    return createKeyError(`${SERVICE} does not take this API key for the library ${video.libraryId}`);
  }
  let message = '';
  try {
    ({ message } = JSON.parse(text));
  } catch {
    // Not from the API itself
  }
  return Object.assign(new Error(message || `HTTP ${response.status} ${text.slice(0, 300)}`.trim()), {
    // The same request gets the same answer
    isFinal: true,
    status: response.status,
  });
}

/**
 * @param {string} path - after the address of the library
 * @param {RequestInit & { headers?: Record<string, string> }} init
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @param {number[]} [allowedStatuses]
 * @returns {Promise<Response>}
 */
async function send(path, init, cfg, request, allowedStatuses = []) {
  let { apiUrl = API_URL, libraryId } = cfg.video;
  let response = await request(`${apiUrl}/library/${libraryId}/videos${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...init.headers,
      AccessKey: getKey(cfg),
    },
  }, ANSWERED_STATUSES);
  if (!response.ok && !allowedStatuses.includes(response.status)) {
    throw await getError(response, cfg);
  }
  return response;
}

/**
 * @param {string} path
 * @param {any} data
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 */
let postJson = (path, data, cfg, request) => send(path, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(data),
}, cfg, request);

/**
 * @param {string} cdnId
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @returns {Promise<any | null>} null if the library does not have this video
 */
async function getVideo(cdnId, cfg, request) {
  let response = await send(`/${cdnId}`, {}, cfg, request, [404]);
  return response.ok ? response.json() : null;
}

/**
 * @param {string} cdnId
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 */
async function deleteVideo(cdnId, cfg, request) {
  await send(`/${cdnId}`, {
    method: 'DELETE',
  }, cfg, request, [404]);
}

/**
 * Marks the errors that are the same for the same file
 * @param {Promise<any>} result
 */
async function withRefusals(result) {
  try {
    await result;
  } catch (error) {
    throw Object.assign(error, {
      isRefused: REFUSED_STATUSES.includes(error.status),
    });
  }
}

/** @param {CITConfig} cfg */
let getFolderUrl = ({ video }) => `${/^https?:\/\//.test(video.host) ? '' : 'https://'}${video.host.replace(/\/+$/, '')}`;

/**
 * @param {any} video - of the API
 * @param {CITConfig} cfg
 * @returns {VideoInfo}
 */
function getVideoInfo({ guid, status, encodeProgress, length, width, height, rotation, availableResolutions, hasMP4Fallback, thumbnailFileName, transcodingMessages }, cfg) {
  let isReady = READY_STATUSES.includes(status);
  let isFailed = FAILED_STATUSES.includes(status);
  let isTurned = Math.abs(rotation || 0) % 180 === 90;
  let folderUrl = `${getFolderUrl(cfg)}/${guid}`;
  let fileHeights = String(availableResolutions || '').split(',').map((size) => parseInt(size)).filter((size) => size <= MAX_FILE_HEIGHT);
  let problem = transcodingMessages?.find((/** @type {any} */ { level }) => level === ERROR_LEVEL);
  return {
    state: isFailed ? 'failed' : isReady ? 'ready' : 'processing',
    // Everybody with the address can watch it, there are no other states
    visibility: 'unlisted',
    ...(isFailed && {
      error: problem?.message || `${SERVICE} could not process this video`,
    }),
    ...(!isReady && encodeProgress && {
      progress: encodeProgress / 100,
    }),
    ...(length && {
      duration: length,
    }),
    ...(width && height && {
      width: isTurned ? height : width,
      height: isTurned ? width : height,
    }),
    ...(isReady && {
      // An own cover gets another name
      posterUrl: `${folderUrl}/${thumbnailFileName || 'thumbnail.jpg'}`,
    }),
    ...(isReady && hasMP4Fallback && fileHeights.length && {
      fileUrl: `${folderUrl}/play_${Math.max(...fileHeights)}p.mp4`,
    }),
  };
}

/** @type {VideoConnector} */
export const bunnyStream = {
  name: SERVICE,

  applyDefaults(cfg) {
    let missing = [
      'libraryId',
      'host',
    ].filter((field) => !cfg.video[field]);
    if (missing.length) {
      throw ConfigError.missing(missing.map((field) => `video.${field}`));
    }
    let { libraryId } = cfg.video;
    let folderUrl = getFolderUrl(cfg);
    if (!/^\d+$/.test(String(libraryId))) {
      throw new ConfigError(`Wrong ID of the video library: ${libraryId}`, {
        'video.libraryId': 'It is a number',
      });
    }
    if (!URL.canParse(folderUrl) || new URL(folderUrl).pathname !== '/') {
      throw new ConfigError(`Wrong host name of the video library: ${cfg.video.host}`, {
        'video.host': 'It looks like my-zone.b-cdn.net',
      });
    }
    cfg.pageUrlTemplate = `${PLAYER_URL}/play/${libraryId}/{UID}`;
    cfg.playerUrlTemplate = `${PLAYER_URL}/embed/${libraryId}/{UID}`;
    cfg.subtitlesUrlTemplate = `${folderUrl}/{UID}/captions/{LANGUAGE}.vtt`;
    cfg.widgetFields = {
      hlsSrc: `${folderUrl}/{UID}/playlist.m3u8`,
    };
  },

  async getAccount(cfg, request) {
    try {
      await send('?itemsPerPage=1', {}, cfg, request);
      return {
        isConnected: true,
        canSignIn: false,
        name: `Library ${cfg.video.libraryId}`,
      };
    } catch (error) {
      if (!error.isKeyError && error.status !== 404) {
        throw error;
      }
      return {
        isConnected: false,
        canSignIn: false,
        error: error.isKeyError ? error.message : `${SERVICE} has no library ${cfg.video.libraryId}`,
      };
    }
  },

  async upload({ filePath, fileSize, sha256, title, oldId, onProgress }, cfg, request) {
    let { apiUrl = API_URL, libraryId } = cfg.video;
    let removeEmpty = async (/** @type {string} */ cdnId) => {
      try {
        await deleteVideo(cdnId, cfg, request);
      } catch (error) {
        console.error(`🔴 [${cfg.name}] An empty video stays on ${SERVICE}, "${title}":`, getErrorMessage(error));
      }
    };
    let { session } = await uploadInParts({
      id: `${filePath}:${sha256}`,
      filePath,
      fileSize,
      protocol: TUS_PARTS,
      async start() {
        let old = oldId && await getVideo(oldId, cfg, request);
        let { guid } = await (await postJson('', {
          title: old?.title || title,
        }, cfg, request)).json();
        let expires = String(Math.floor((Date.now() + UPLOAD_LIMIT) / 1000));
        /** @type {Record<string, string>} */
        let headers = {
          'Tus-Resumable': '1.0.0',
          AuthorizationSignature: crypto.createHash('sha256').update(`${libraryId}${getKey(cfg)}${expires}${guid}`).digest('hex'),
          AuthorizationExpire: expires,
          LibraryId: String(libraryId),
          VideoId: guid,
        };
        let uploadUrl = `${apiUrl}/tusupload`;
        try {
          let response = await request(uploadUrl, {
            method: 'POST',
            headers: {
              ...headers,
              'Upload-Length': String(fileSize),
              'Upload-Metadata': `title ${Buffer.from(title).toString('base64')}`,
            },
          }, ANSWERED_STATUSES);
          if (!response.ok) {
            throw await getError(response, cfg);
          }
          return {
            url: new URL(response.headers.get('location'), uploadUrl).href,
            headers,
            videoId: guid,
          };
        } catch (error) {
          await removeEmpty(guid);
          throw error;
        }
      },
      send: async (url, init) => {
        let response = await request(url, init, [
          ...ANSWERED_STATUSES,
          ...PART_STATUSES,
        ]);
        if (!response.ok && !PART_STATUSES.includes(response.status)) {
          throw await getError(response, cfg);
        }
        return response;
      },
      cancel: ({ videoId }) => removeEmpty(videoId),
      onProgress,
    });
    return {
      cdnId: session.videoId,
    };
  },

  async getInfo(cdnIds, cfg, request) {
    /** @type {Record<string, VideoInfo>} */
    let result = {};
    let wanted = new Set(cdnIds);
    let add = (/** @type {any} */ video) => {
      if (wanted.delete(video.guid)) {
        result[video.guid] = getVideoInfo(video, cfg);
      }
    };
    // For a lot of videos the pages of the library need fewer requests
    let pages = 1;
    for (let page = 1; page <= pages && wanted.size > pages - page + 1; page++) {
      let { items, totalItems } = await (await send(`?page=${page}&itemsPerPage=${PAGE_SIZE}`, {}, cfg, request)).json();
      pages = Math.ceil(totalItems / PAGE_SIZE);
      items.forEach(add);
    }
    await runLimited([...wanted], REQUESTS_LIMIT, async (cdnId) => {
      let video = await getVideo(cdnId, cfg, request);
      if (video) {
        add(video);
      }
    });
    return result;
  },

  async setCover(cdnId, imgBytes, cfg, request) {
    await withRefusals(send(`/${cdnId}/thumbnail`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
      },
      body: new Uint8Array(imgBytes),
    }, cfg, request));
  },

  async setSubtitles(cdnId, { language, label, content }, cfg, request) {
    let track = `${cdnId}/captions/${language}`;
    await withRefusals(postJson(`/${track}`, {
      srclang: language,
      label,
      captionsFile: Buffer.from(toWebVtt(Buffer.from(content).toString())).toString('base64'),
    }, cfg, request));
    return track;
  },

  async removeSubtitles(trackId, cfg, request) {
    await send(`/${trackId}`, {
      method: 'DELETE',
    }, cfg, request, [404]);
  },

  remove: ({ cdnId }, cfg, request) => deleteVideo(cdnId, cfg, request),
};

export default bunnyStream;
