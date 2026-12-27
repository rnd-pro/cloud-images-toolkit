import { runLimited } from '../../iso/runLimited.js';
import { VIDEO_SERVICES } from '../../iso/videoServices.js';
import { ConfigError } from '../ConfigError.js';
import { readKey } from '../readKey.js';
import { getErrorMessage } from '../request.js';
import { toWebVtt } from './toWebVtt.js';
import { TUS_PARTS, uploadInParts } from './uploadInParts.js';
import { ANSWERED_STATUSES, createKeyError, getHostUrl, isHostUrl, PART_STATUSES, withRefusals } from './videoRequests.js';

const { name: SERVICE } = VIDEO_SERVICES.cloudflare;
const API_URL = 'https://api.cloudflare.com/client/v4';

/** Videos in one answer, the largest number that the API gives */
const PAGE_SIZE = 1000;
const REQUESTS_LIMIT = 4;

/** Codes of the API for a text that can not be a token */
const TOKEN_ERRORS = [6003, 6111];

/** The first frame is often black */
const COVER_PLACE = .1;

const POSTER_QUERY = 'width=1280&height=1280&fit=clip';

/** @param {CITConfig} cfg */
function getHeaders(cfg) {
  let token = readKey(cfg);
  if (!token) {
    throw createKeyError(`Save an API token of Cloudflare with the permission "Stream: Edit" as ${cfg.apiKeyPath}`);
  }
  return {
    Authorization: `Bearer ${token}`,
  };
}

/**
 * @param {Response} response
 * @param {CITConfig} cfg
 * @returns {Promise<Error>}
 */
async function getError(response, { video }) {
  let text = await response.text();
  /** @type {{ code?: number, message?: string }} */
  let problem = {};
  try {
    problem = JSON.parse(text).errors?.[0] || {};
  } catch {
    // Not from the API itself
  }
  if ([401, 403].includes(response.status) || TOKEN_ERRORS.includes(problem.code)) {
    return createKeyError(`${SERVICE} does not take this API token for the account ${video.accountId}. The token needs the permission "Stream: Edit"`);
  }
  return Object.assign(new Error(problem.message || `HTTP ${response.status} ${text.slice(0, 300)}`.trim()), {
    // The same request gets the same answer
    isFinal: true,
    status: response.status,
  });
}

/** @param {CITConfig} cfg */
let getStreamUrl = ({ video }) => `${video.apiUrl || API_URL}/accounts/${video.accountId}/stream`;

/**
 * The API gives the address for the parts of a file, and the token must not go to other websites
 * @param {string} url
 * @param {CITConfig} cfg
 */
function isTrusted(url, cfg) {
  let { origin, protocol, hostname } = new URL(url);
  return origin === new URL(getStreamUrl(cfg)).origin || protocol === 'https:' && hostname.endsWith('.cloudflare.com');
}

/**
 * @param {string} path - after the address of the videos
 * @param {RequestInit & { headers?: Record<string, string> }} init
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @param {number[]} [allowedStatuses]
 * @returns {Promise<Response>}
 */
async function send(path, init, cfg, request, allowedStatuses = []) {
  let response = await request(`${getStreamUrl(cfg)}${path}`, {
    ...init,
    headers: {
      ...init.headers,
      ...getHeaders(cfg),
    },
  }, ANSWERED_STATUSES);
  if (!response.ok && !allowedStatuses.includes(response.status)) {
    throw await getError(response, cfg);
  }
  return response;
}

/**
 * @param {string} path
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @returns {Promise<any | null>} null if the account does not have it
 */
async function getResult(path, cfg, request) {
  let response = await send(path, {}, cfg, request, [404]);
  return response.ok ? (await response.json()).result : null;
}

/**
 * @param {string} cdnId
 * @param {object} data
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 */
async function changeVideo(cdnId, data, cfg, request) {
  await send(`/${cdnId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      uid: cdnId,
      ...data,
    }),
  }, cfg, request);
}

/**
 * @param {string} path
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 */
async function remove(path, cfg, request) {
  await send(`/${path}`, {
    method: 'DELETE',
  }, cfg, request, [404]);
}

/**
 * Pages can play a video without the player of the service only as an MP4 file, and it is made only after a request
 * @param {string} cdnId
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @returns {Promise<{ isWaiting: boolean, fileUrl: string | null }>}
 */
async function getFile(cdnId, cfg, request) {
  let path = `/${cdnId}/downloads`;
  let file = (await getResult(path, cfg, request))?.default;
  if (!file) {
    try {
      file = (await (await send(`${path}/default`, {
        method: 'POST',
      }, cfg, request)).json()).result?.default;
    } catch (error) {
      if (!error.status) {
        throw error;
      }
      console.error(`🔴 [${cfg.name}] ${SERVICE} does not make the MP4 file of ${cdnId}:`, getErrorMessage(error));
    }
  }
  return {
    isWaiting: file?.status === 'inprogress',
    fileUrl: file?.status === 'ready' ? `${getHostUrl(cfg.video.customerSubdomain)}/${cdnId}/downloads/default.mp4` : null,
  };
}

/**
 * @param {any} video - of the API
 * @param {CITConfig} cfg
 * @returns {VideoInfo}
 */
function getVideoInfo({ uid, status = {}, duration, input = {}, requireSignedURLs }, cfg) {
  let isReady = status.state === 'ready';
  let isFailed = status.state === 'error';
  let progress = Number(status.pctComplete);
  return {
    state: isFailed ? 'failed' : isReady ? 'ready' : 'processing',
    visibility: requireSignedURLs ? 'private' : 'unlisted',
    ...(isFailed && {
      error: status.errorReasonText || `${SERVICE} could not process this video`,
    }),
    ...(!isReady && progress && {
      progress: progress / 100,
    }),
    // Unknown values are -1
    ...(duration > 0 && {
      duration,
    }),
    ...(input.width > 0 && input.height > 0 && {
      width: input.width,
      height: input.height,
    }),
    ...(isReady && {
      posterUrl: `${getHostUrl(cfg.video.customerSubdomain)}/${uid}/thumbnails/thumbnail.jpg?${POSTER_QUERY}`,
    }),
  };
}

/** @param {Record<string, string>} data */
let toMetadata = (data) => Object.entries(data).map(([name, value]) => `${name} ${Buffer.from(value).toString('base64')}`.trim()).join(',');

/** @type {VideoConnector} */
export const cloudflareStream = {
  name: SERVICE,

  applyDefaults(cfg) {
    let { accountId, customerSubdomain } = cfg.video;
    let missing = Object.entries({
      accountId,
      customerSubdomain,
    }).filter(([, value]) => !value).map(([field]) => `video.${field}`);
    if (missing.length) {
      throw ConfigError.missing(missing);
    }
    if (!/^[\da-f]{32}$/i.test(accountId)) {
      throw new ConfigError(`Wrong ID of the Cloudflare account: ${accountId}`, {
        'video.accountId': 'It has 32 letters and digits',
      });
    }
    let hostUrl = getHostUrl(customerSubdomain);
    if (!isHostUrl(hostUrl) || !hostUrl.includes('.')) {
      throw new ConfigError(`Wrong host name of ${SERVICE}: ${customerSubdomain}`, {
        'video.customerSubdomain': 'It looks like customer-1a2b3c.cloudflarestream.com',
      });
    }
    cfg.pageUrlTemplate = `${hostUrl}/{UID}/watch`;
    cfg.playerUrlTemplate = `${hostUrl}/{UID}/iframe`;
    cfg.widgetFields = {
      hlsSrc: `${hostUrl}/{UID}/manifest/video.m3u8`,
    };
  },

  async getAccount(cfg, request) {
    let { accountId } = cfg.video;
    try {
      let result = await getResult('?limit=1', cfg, request);
      return {
        isConnected: Boolean(result),
        canSignIn: false,
        ...(result ? {
          name: `Account ${accountId.slice(0, 6)}...`,
        } : {
          error: `Cloudflare has no account ${accountId}`,
        }),
      };
    } catch (error) {
      if (!error.isKeyError) {
        throw error;
      }
      return {
        isConnected: false,
        canSignIn: false,
        error: error.message,
      };
    }
  },

  async upload({ filePath, fileSize, sha256, title, visibility, oldId, onProgress }, cfg, request) {
    let { session } = await uploadInParts({
      id: `${filePath}:${sha256}`,
      filePath,
      fileSize,
      protocol: TUS_PARTS,
      async start() {
        let old = oldId && await getResult(`/${oldId}`, cfg, request);
        let response = await send('', {
          method: 'POST',
          headers: {
            'Tus-Resumable': '1.0.0',
            'Upload-Length': String(fileSize),
            'Upload-Metadata': toMetadata({
              name: old?.meta?.name || title,
              thumbnailtimestamppct: String(COVER_PLACE),
              ...(visibility === 'private' && {
                requiresignedurls: '',
              }),
            }),
          },
        }, cfg, request);
        return {
          url: new URL(response.headers.get('location'), getStreamUrl(cfg)).href,
          headers: {
            'Tus-Resumable': '1.0.0',
          },
          videoId: response.headers.get('stream-media-id'),
        };
      },
      send: async (url, init) => {
        let response = await request(url, {
          ...init,
          headers: {
            ...init.headers,
            ...(isTrusted(url, cfg) && getHeaders(cfg)),
          },
        }, [
          ...ANSWERED_STATUSES,
          ...PART_STATUSES,
        ]);
        if (!response.ok && !PART_STATUSES.includes(response.status)) {
          throw await getError(response, cfg);
        }
        return response;
      },
      cancel: async ({ videoId }) => {
        try {
          await remove(videoId, cfg, request);
        } catch (error) {
          console.error(`🔴 [${cfg.name}] An empty video stays on ${SERVICE}, "${title}":`, getErrorMessage(error));
        }
      },
      onProgress,
    });
    return {
      cdnId: session.videoId,
    };
  },

  async getInfo(cdnIds, cfg, request, isFull) {
    /** @type {Record<string, VideoInfo>} */
    let result = {};
    let wanted = new Set(cdnIds);
    let add = (/** @type {any} */ video) => {
      if (wanted.delete(video.uid)) {
        result[video.uid] = getVideoInfo(video, cfg);
      }
    };
    // For a lot of videos the list needs fewer requests. It has no pages, the next part is older than the last video
    let before = '';
    while (wanted.size > REQUESTS_LIMIT) {
      let videos = await getResult(`?limit=${PAGE_SIZE}${before && `&before=${encodeURIComponent(before)}`}`, cfg, request) || [];
      videos.forEach(add);
      let last = videos.at(-1)?.created;
      if (videos.length < PAGE_SIZE || last === before) {
        break;
      }
      before = last;
    }
    await runLimited([...wanted], REQUESTS_LIMIT, async (cdnId) => {
      let video = await getResult(`/${cdnId}`, cfg, request);
      if (video) {
        add(video);
      }
    });
    if (isFull) {
      let ready = Object.keys(result).filter((cdnId) => result[cdnId].state === 'ready');
      await runLimited(ready, REQUESTS_LIMIT, async (cdnId) => {
        let { isWaiting, fileUrl } = await getFile(cdnId, cfg, request);
        result[cdnId].fileUrl = fileUrl;
        if (isWaiting) {
          result[cdnId].state = 'processing';
        }
      });
    }
    return result;
  },

  setVisibility: (cdnId, visibility, cfg, request) => changeVideo(cdnId, {
    requireSignedURLs: visibility === 'private',
  }, cfg, request),

  async setCover(cdnId, { time, duration }, cfg, request) {
    // Images are only in widgets and in the code for pages
    if (time !== undefined && duration) {
      await withRefusals(changeVideo(cdnId, {
        thumbnailTimestampPct: Math.min(time / duration, 1),
      }, cfg, request));
    }
  },

  async setSubtitles(cdnId, { language, content }, cfg, request) {
    let track = `${cdnId}/captions/${language}`;
    let body = new FormData();
    body.append('file', new Blob([
      toWebVtt(Buffer.from(content).toString()),
    ], {
      type: 'text/vtt',
    }), `${language}.vtt`);
    await withRefusals(send(`/${track}`, {
      method: 'PUT',
      body,
    }, cfg, request));
    return track;
  },

  removeSubtitles: remove,

  remove: ({ cdnId }, cfg, request) => remove(cdnId, cfg, request),
};

export default cloudflareStream;
