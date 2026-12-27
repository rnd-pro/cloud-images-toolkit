import crypto from 'crypto';
import { FakeVideoService } from './FakeVideoService.js';

const ACCOUNT = '0123456789abcdef0123456789abcdef';
const TOKEN = 'stream-token';

/**
 * @typedef {Object} FakeCloudflareVideo
 * @property {string} uid
 * @property {string} created
 * @property {string} name
 * @property {string} state
 * @property {boolean} requireSignedURLs
 * @property {number} thumbnailTimestampPct
 * @property {'inprogress' | 'ready' | 'error'} [fileStatus] - of the MP4 file, it is made only after a request
 */

/** Cloudflare Stream on this computer: one account with resumable uploads */
export class FakeCloudflareStream extends FakeVideoService {

  /** @type {Map<string, FakeCloudflareVideo>} */
  videos = new Map();
  /** Subtitles by `<video>/<language>`
   * @type {Map<string, string>} */
  captions = new Map();
  /** State of the uploaded videos */
  state = 'ready';
  /** State of the MP4 files after the request
   * @type {FakeCloudflareVideo['fileStatus']} */
  fileStatus = 'ready';
  key = TOKEN;

  /** @returns {VideoConfig} */
  get config() {
    return {
      service: 'cloudflare',
      accountId: ACCOUNT,
      customerSubdomain: this.url,
      apiUrl: this.url,
    };
  }

  /**
   * Adds a video that is already processed
   * @param {Partial<FakeCloudflareVideo>} [data]
   * @returns {string} its ID
   */
  addVideo(data) {
    let uid = crypto.randomBytes(16).toString('hex');
    this.videos.set(uid, {
      uid,
      // Each video is older than the next one
      created: new Date(Date.UTC(2026, 0, 1, 0, 0, this.videos.size)).toISOString(),
      name: 'Video',
      state: this.state,
      requireSignedURLs: false,
      thumbnailTimestampPct: 0,
      ...data,
    });
    return uid;
  }

  /** @param {string} id */
  finishUpload(id) {
    this.videos.get(id).state = this.state;
  }

  /** @type {FakeVideoService['respond']} */
  respond(req, res, { pathname, searchParams }, body, answer) {
    let [, folder, account, resource, ...parts] = pathname.split('/');
    let refuse = (/** @type {number} */ status, /** @type {number} */ code, /** @type {string} */ message) => answer({
      success: false,
      errors: [
        {
          code,
          message,
        },
      ],
    }, status);
    if (folder !== 'accounts') {
      this.answerFile(pathname, req, res);
    } else if (req.headers.authorization !== `Bearer ${this.key}`) {
      refuse(403, 10000, 'Authentication error');
    } else if (account !== ACCOUNT || resource !== 'stream') {
      refuse(404, 7003, 'Could not route to this address');
    } else if (parts[0] === 'upload') {
      this.answerPart(parts[1], req, body, answer);
    } else if (!parts[0] && req.method === 'POST') {
      this.#startVideo(req, answer);
    } else if (!parts[0]) {
      this.#answerList(searchParams, answer);
    } else if (!this.videos.has(parts[0])) {
      refuse(404, 10003, 'Not Found');
    } else {
      this.#answerVideo(req, parts, body, answer);
    }
  }

  /**
   * @param {import('http').IncomingMessage} req
   * @param {import('./FakeVideoService.js').Answer} answer
   */
  #startVideo(req, answer) {
    let metadata = Object.fromEntries(String(req.headers['upload-metadata']).split(',').map((pair) => {
      let [name, value = ''] = pair.split(' ');
      return [name, Buffer.from(value, 'base64').toString()];
    }));
    let id = this.addVideo({
      name: metadata.name,
      state: 'pendingupload',
      requireSignedURLs: 'requiresignedurls' in metadata,
      thumbnailTimestampPct: Number(metadata.thumbnailtimestamppct),
    });
    this.startUpload(id, req);
    answer(null, 201, {
      Location: `${this.url}/accounts/${ACCOUNT}/stream/upload/${id}?tusv2=true`,
      'stream-media-id': id,
    });
  }

  /** @param {FakeCloudflareVideo} video */
  #getModel({ uid, created, name, state, requireSignedURLs }) {
    let isReady = state === 'ready';
    return {
      uid,
      created,
      meta: {
        name,
      },
      requireSignedURLs,
      status: {
        state,
        pctComplete: isReady ? '100.000000' : state === 'inprogress' ? '40.000000' : '',
        errorReasonText: state === 'error' ? 'The file has no video' : '',
      },
      duration: isReady ? 65 : -1,
      input: {
        width: isReady ? 1920 : -1,
        height: isReady ? 1080 : -1,
      },
    };
  }

  /**
   * @param {URLSearchParams} params
   * @param {import('./FakeVideoService.js').Answer} answer
   */
  #answerList(params, answer) {
    let before = params.get('before');
    answer({
      result: [...this.videos.values()]
        .reverse()
        .filter(({ created }) => !before || created < before)
        .slice(0, Number(params.get('limit')))
        .map((video) => this.#getModel(video)),
    });
  }

  /**
   * @param {import('http').IncomingMessage} req
   * @param {string[]} parts
   * @param {Buffer} body
   * @param {import('./FakeVideoService.js').Answer} answer
   */
  async #answerVideo({ method, headers }, [uid, resource, name], body, answer) {
    let video = this.videos.get(uid);
    if (resource === 'downloads') {
      if (method === 'POST') {
        video.fileStatus = this.fileStatus;
      }
      answer({
        result: video.fileStatus ? {
          default: {
            status: video.fileStatus,
          },
        } : {},
      });
    } else if (resource === 'captions' && method === 'DELETE') {
      answer(null, this.captions.delete(`${uid}/${name}`) ? 200 : 404);
    } else if (resource === 'captions') {
      let form = await new Response(new Uint8Array(body), {
        headers: {
          'Content-Type': headers['content-type'],
        },
      }).formData();
      this.captions.set(`${uid}/${name}`, await /** @type {File} */ (form.get('file')).text());
      answer({
        result: {},
      });
    } else if (method === 'DELETE') {
      this.videos.delete(uid);
      this.files.delete(uid);
      answer(null);
    } else {
      if (method === 'POST') {
        Object.assign(video, JSON.parse(body.toString()));
      }
      answer({
        result: this.#getModel(video),
      });
    }
  }

}

export default FakeCloudflareStream;
