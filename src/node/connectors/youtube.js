import crypto from 'crypto';
import { VIDEO_SERVICES } from '../../iso/videoServices.js';
import { SignInError, getAccessToken, hasSignIn, startSignIn } from '../googleAuth.js';
import { GOOGLE_PARTS, uploadInParts } from './uploadInParts.js';

const API_URL = 'https://www.googleapis.com';

/** Uploads, changes, covers, subtitles and deletion */
const SCOPE = 'https://www.googleapis.com/auth/youtube.force-ssl';

/** Videos in one request */
const LIST_LIMIT = 50;

const MAX_TITLE_LENGTH = 100;
const MAX_ALT_BYTES = 5000;
const MAX_TAGS_LENGTH = 500;

/** Everything except for the statuses that `request` repeats after a pause */
const ANSWERED_STATUSES = [400, 401, 403, 404, 409, 410, 412, 413];

/** 308 is the answer to each part, the upload goes on after the others */
const PART_STATUSES = [308, 404, 410, 500, 502, 503, 504];

/** Fields that YouTube resets if they are not in the request */
const STATUS_FIELDS = [
  'embeddable',
  'license',
  'publicStatsViewable',
  'selfDeclaredMadeForKids',
];

/** @type {Record<string, string>} */
const REASONS = {
  quotaExceeded: 'The daily limit of the YouTube API is used up, it starts again at midnight Pacific Time',
  uploadLimitExceeded: 'YouTube takes no more videos from this channel today',
  youtubeSignupRequired: 'This Google account has no YouTube channel',
};

/** @type {Record<string, string>} */
const COVER_REFUSALS = {
  forbidden: 'YouTube takes own covers only from verified accounts. Verify yours at youtube.com/verify',
  invalidImage: 'YouTube takes only JPG and PNG covers',
  uploadTooLarge: 'YouTube takes covers up to 50 MB',
  videoNotFound: 'YouTube does not have this video any more',
};

/** @type {Record<string, string>} */
const SUBTITLE_REFUSALS = {
  captionExists: 'YouTube already has other subtitles in this language. Delete them in YouTube Studio first',
  invalidMetadata: 'YouTube does not know this language',
  uploadTooLarge: 'The file is too large for YouTube',
  videoNotFound: COVER_REFUSALS.videoNotFound,
};

/** @type {Record<string, string>} */
const FAILURES = {
  codec: 'YouTube does not support the codec of this file',
  conversion: 'YouTube could not convert this file',
  emptyFile: 'The file is empty',
  invalidFile: 'YouTube does not support this type of file',
  tooSmall: 'The file is too small',
  uploadAborted: 'The upload was stopped',
  duplicate: 'YouTube already has this video',
  length: 'The video is too long for this channel. Verify the account to upload videos over 15 minutes',
};

/** @param {string} text */
let clean = (text) => text.replaceAll(/[<>]/g, '');

/**
 * @param {string} text
 * @param {number} limit
 */
function cutBytes(text, limit) {
  let bytes = Buffer.from(text);
  // A letter that is cut in the middle is dropped
  return bytes.length > limit ? new TextDecoder().decode(bytes.subarray(0, limit)).replace(/\uFFFD+$/, '') : text;
}

/** @param {string[]} tags */
function getTags(tags) {
  let length = 0;
  return tags.map(clean).filter((tag) => {
    // Quotes around a tag with a space and the comma after it are counted too
    length += tag.length + (tag.includes(' ') ? 3 : 1);
    return length <= MAX_TAGS_LENGTH;
  });
}

/**
 * @param {Response} response
 * @returns {Promise<Error>}
 */
async function getError(response) {
  let text = await response.text();
  /** @type {any} */
  let error;
  try {
    ({ error } = JSON.parse(text));
  } catch {
    // Not from the API itself
  }
  let reason = error?.errors?.[0]?.reason;
  let message = REASONS[reason] || error?.message?.replaceAll(/<[^>]+>/g, '') || `HTTP ${response.status} ${text.slice(0, 300)}`.trim();
  return Object.assign(new Error(message), {
    // The same request gets the same answer
    isFinal: true,
    reason,
  });
}

/**
 * @param {string} url
 * @param {RequestInit & { headers?: Record<string, string> }} init
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @param {number[]} [allowedStatuses]
 * @returns {Promise<Response>}
 */
async function send(url, init, cfg, request, allowedStatuses = []) {
  let run = async (isNew = false) => request(url, {
    ...init,
    headers: {
      ...init.headers,
      Authorization: `Bearer ${await getAccessToken(cfg, request, isNew)}`,
    },
  }, [
    ...ANSWERED_STATUSES,
    ...allowedStatuses,
  ]);

  let response = await run();
  if (response.status === 401) {
    await response.body?.cancel();
    response = await run(true);
  }
  if (!response.ok && !allowedStatuses.includes(response.status)) {
    throw await getError(response);
  }
  return response;
}

/**
 * @param {string} path
 * @param {Record<string, string>} params
 * @param {CITConfig} cfg
 */
let getApiUrl = (path, params, cfg) => `${cfg.video.apiUrl || API_URL}${path}?${new URLSearchParams(params)}`;

/**
 * Runs a request, and marks the errors that are the same for the same file
 * @template T
 * @param {Record<string, string>} refusals - texts by the reasons of YouTube
 * @param {() => Promise<T>} run
 * @returns {Promise<T>}
 */
async function withRefusals(refusals, run) {
  try {
    return await run();
  } catch (error) {
    if (!Object.hasOwn(refusals, error.reason || '')) {
      throw error;
    }
    throw Object.assign(new Error(refusals[error.reason]), {
      isFinal: true,
      isRefused: true,
    });
  }
}

/**
 * @param {'POST' | 'PUT'} method - for new or existing subtitles
 * @param {any} data
 * @param {Uint8Array} content
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @returns {Promise<string>} ID of the subtitles
 */
async function sendCaptions(method, data, content, cfg, request) {
  let boundary = `cit-${crypto.randomUUID()}`;
  let response = await send(getApiUrl('/upload/youtube/v3/captions', {
    uploadType: 'multipart',
    part: data.snippet ? 'snippet' : 'id',
  }, cfg), {
    method,
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(data)}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`),
      content,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]),
  }, cfg, request);
  return (await response.json()).id;
}

/**
 * @param {string} path
 * @param {Record<string, string>} params
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @returns {Promise<any[]>}
 */
async function getItems(path, params, cfg, request) {
  let response = await send(getApiUrl(path, params, cfg), {}, cfg, request);
  return (await response.json()).items || [];
}

/**
 * @param {string} [text] - for example `PT1H2M3S`
 * @returns {number}
 */
export function parseDuration(text = '') {
  let [, days, hours, minutes, seconds] = text.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/) || [];
  return [days, hours, minutes, seconds].reduce((sum, value, i) => sum * [1, 24, 60, 60][i] + (Number(value) || 0), 0);
}

/**
 * @param {any} item - video of the API
 * @returns {VideoInfo}
 */
function getVideoInfo({ snippet, status, contentDetails, processingDetails, fileDetails }) {
  let { uploadStatus, failureReason, rejectionReason, privacyStatus } = status;
  let { partsProcessed, partsTotal } = processingDetails?.processingProgress || {};
  let stream = fileDetails?.videoStreams?.[0];
  let isTurned = stream && ['clockwise', 'counterClockwise'].includes(stream.rotation);
  let isFailed = ['failed', 'rejected', 'deleted'].includes(uploadStatus);
  let reason = failureReason || rejectionReason;
  return {
    state: isFailed ? 'failed' : uploadStatus === 'processed' ? 'ready' : 'processing',
    visibility: privacyStatus,
    ...(isFailed && {
      error: FAILURES[reason] || (reason ? `YouTube refuses this video: ${reason}` : 'YouTube could not process this video'),
    }),
    ...(Number(partsTotal) && {
      progress: Number(partsProcessed) / Number(partsTotal),
    }),
    // It is 0 until the video is processed
    ...(parseDuration(contentDetails?.duration) && {
      duration: parseDuration(contentDetails.duration),
    }),
    ...(stream?.widthPixels && {
      width: isTurned ? stream.heightPixels : stream.widthPixels,
      height: isTurned ? stream.widthPixels : stream.heightPixels,
    }),
    posterUrl: snippet?.thumbnails?.maxres?.url,
  };
}

/**
 * @param {VideoUploadSource} video
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 */
async function getSnippet({ title, alt, tags, oldId }, cfg, request) {
  let [old] = oldId ? await getItems('/youtube/v3/videos', {
    part: 'snippet',
    id: oldId,
  }, cfg, request) : [];
  if (old) {
    let { title, description, tags, categoryId, defaultLanguage, defaultAudioLanguage } = old.snippet;
    return {
      title,
      description,
      tags,
      categoryId,
      defaultLanguage,
      defaultAudioLanguage,
    };
  }
  return {
    title: clean(title).trim().slice(0, MAX_TITLE_LENGTH) || 'Video',
    description: cutBytes(clean(alt), MAX_ALT_BYTES),
    tags: getTags(tags),
  };
}

/** @type {VideoConnector} */
export const youtube = {
  name: VIDEO_SERVICES.youtube.name,

  applyDefaults(cfg) {
    // The size of the widest cover without black bars that each video has
    cfg.previewUrlTemplate = 'https://i.ytimg.com/vi/{UID}/mqdefault.jpg';
    cfg.pageUrlTemplate = 'https://youtu.be/{UID}';
    cfg.playerUrlTemplate = 'https://www.youtube-nocookie.com/embed/{UID}';
    cfg.widgetFields = {
      youtubeId: '{UID}',
    };
  },

  async getAccount(cfg, request) {
    let canSignIn = false;
    try {
      let isKnown = hasSignIn(cfg);
      canSignIn = true;
      if (!isKnown) {
        return {
          isConnected: false,
          canSignIn,
        };
      }
      let [channel] = await getItems('/youtube/v3/channels', {
        part: 'snippet',
        mine: 'true',
      }, cfg, request);
      return channel ? {
        isConnected: true,
        canSignIn,
        name: channel.snippet.title,
      } : {
        isConnected: false,
        canSignIn,
        error: REASONS.youtubeSignupRequired,
      };
    } catch (error) {
      if (error instanceof SignInError) {
        return {
          isConnected: false,
          canSignIn,
          error: error.message,
        };
      }
      throw error;
    }
  },

  signIn: (cfg, request) => startSignIn(cfg, SCOPE, request),

  async upload(video, cfg, request) {
    let { filePath, fileSize, sha256, visibility, onProgress } = video;
    let start = async () => {
      let response = await send(getApiUrl('/upload/youtube/v3/videos', {
        uploadType: 'resumable',
        part: 'snippet,status',
        // A new video of a changed file is not news for the subscribers
        notifySubscribers: 'false',
      }, cfg), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Upload-Content-Length': String(fileSize),
          'X-Upload-Content-Type': 'application/octet-stream',
        },
        body: JSON.stringify({
          snippet: await getSnippet(video, cfg, request),
          status: {
            privacyStatus: visibility,
          },
        }),
      }, cfg, request);
      return {
        url: response.headers.get('location'),
      };
    };
    let { response } = await uploadInParts({
      id: `${filePath}:${sha256}`,
      filePath,
      fileSize,
      protocol: GOOGLE_PARTS,
      start,
      send: (url, init) => send(url, init, cfg, request, PART_STATUSES),
      onProgress,
    });
    let { id, snippet } = await response.json();
    return {
      cdnId: id,
      uploadDate: snippet?.publishedAt,
    };
  },

  async getInfo(cdnIds, cfg, request, isFull) {
    /** @type {Record<string, VideoInfo>} */
    let result = {};
    for (let i = 0; i < cdnIds.length; i += LIST_LIMIT) {
      let items = await getItems('/youtube/v3/videos', {
        // The last two are only for the videos of this channel
        part: `snippet,status,contentDetails${isFull ? ',processingDetails,fileDetails' : ''}`,
        id: cdnIds.slice(i, i + LIST_LIMIT).join(),
        maxResults: String(LIST_LIMIT),
      }, cfg, request);
      items.forEach((item) => {
        result[item.id] = getVideoInfo(item);
      });
    }
    return result;
  },

  async setVisibility(cdnId, visibility, cfg, request) {
    let [video] = await getItems('/youtube/v3/videos', {
      part: 'status',
      id: cdnId,
    }, cfg, request);
    if (!video) {
      throw new Error('YouTube does not have this video any more');
    }
    await send(getApiUrl('/youtube/v3/videos', {
      part: 'status',
    }, cfg), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: cdnId,
        status: {
          ...Object.fromEntries(STATUS_FIELDS.map((field) => [field, video.status[field]])),
          privacyStatus: visibility,
        },
      }),
    }, cfg, request);
  },

  async setCover(cdnId, { readImage }, cfg, request) {
    let imgBytes = await readImage();
    await withRefusals(COVER_REFUSALS, () => send(getApiUrl('/upload/youtube/v3/thumbnails/set', {
      videoId: cdnId,
      uploadType: 'media',
    }, cfg), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
      },
      body: new Uint8Array(imgBytes),
    }, cfg, request));
  },

  async setSubtitles(cdnId, { language, content, trackId }, cfg, request) {
    return withRefusals(SUBTITLE_REFUSALS, async () => {
      if (trackId) {
        try {
          return await sendCaptions('PUT', {
            id: trackId,
          }, content, cfg, request);
        } catch (error) {
          // Deleted on the website, so they are added again
          if (error.reason !== 'captionNotFound') {
            throw error;
          }
        }
      }
      return sendCaptions('POST', {
        snippet: {
          videoId: cdnId,
          language,
          // YouTube shows the name of the language
          name: '',
        },
      }, content, cfg, request);
    });
  },

  async removeSubtitles(trackId, cfg, request) {
    await send(getApiUrl('/youtube/v3/captions', {
      id: trackId,
    }, cfg), {
      method: 'DELETE',
    }, cfg, request, [404]);
  },

  async remove({ cdnId }, cfg, request) {
    await send(getApiUrl('/youtube/v3/videos', {
      id: cdnId,
    }, cfg), {
      method: 'DELETE',
    }, cfg, request, [404]);
  },
};

export default youtube;
