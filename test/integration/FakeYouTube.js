import crypto from 'crypto';
import { once } from 'events';
import http from 'http';

/**
 * @typedef {Object} FakeVideo
 * @property {string} id
 * @property {any} snippet
 * @property {any} status
 * @property {Buffer} content
 */

const PART_UNIT = 256 * 1024;

/** Google and YouTube on this computer: the sign-in, resumable uploads and videos of one channel */
export class FakeYouTube {

  /** @type {Map<string, FakeVideo>} */
  videos = new Map();
  /** Uploads that are not finished: by the ID of the future video
   * @type {Map<string, FakeVideo & { size: number }>} */
  uploads = new Map();
  /** Covers by the IDs of the videos
   * @type {Map<string, Buffer>} */
  covers = new Map();
  /** Subtitles by their IDs
   * @type {Map<string, { videoId: string, language: string, content: string }>} */
  captions = new Map();
  #captionsCount = 0;
  /** IDs of deleted videos are not used again */
  #videosCount = 0;
  /** Reason why covers are refused */
  coverError = '';
  /** Connections that are lost after the next parts. The parts are saved */
  lostConnections = 0;
  /** Milliseconds for each part */
  partPause = 0;
  uploadStatus = 'processed';
  progress = 0;
  refreshToken = 'refresh-1';
  #challenge = '';
  #accessToken = 'access-1';
  #server = http.createServer((req, res) => this.#respond(req, res));

  /** @param {number} [port] */
  async start(port = 0) {
    this.#server.listen(port, '127.0.0.1');
    await once(this.#server, 'listening');
    this.url = `http://127.0.0.1:${/** @type {import('net').AddressInfo} */ (this.#server.address()).port}`;
  }

  stop() {
    this.#server.close();
    this.#server.closeAllConnections();
  }

  /** The file that Google Cloud gives for a "Desktop app" client */
  get client() {
    return {
      installed: {
        client_id: 'client',
        client_secret: 'client-secret',
        auth_uri: `${this.url}/auth`,
        token_uri: `${this.url}/token`,
      },
    };
  }

  /**
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   */
  async #respond(req, res) {
    let { pathname, searchParams } = new URL(req.url, this.url);
    let body;
    try {
      body = Buffer.concat(await Array.fromAsync(req));
    } catch {
      return;
    }
    let answer = (/** @type {any} */ data, status = 200, headers = {}) => {
      res.writeHead(status, headers);
      res.end(data && JSON.stringify(data));
    };

    if (pathname === '/auth') {
      this.#challenge = searchParams.get('code_challenge');
      answer(null, 302, {
        Location: `${searchParams.get('redirect_uri')}?code=code-1&state=${searchParams.get('state')}`,
      });
    } else if (pathname === '/token') {
      this.#answerToken(new URLSearchParams(body.toString()), answer);
    } else if (req.headers.authorization !== `Bearer ${this.#accessToken}`) {
      answer({
        error: {
          message: 'Invalid Credentials',
        },
      }, 401);
    } else if (pathname === '/youtube/v3/channels') {
      answer({
        items: [
          {
            snippet: {
              title: 'Test channel',
            },
          },
        ],
      });
    } else if (pathname === '/upload/youtube/v3/videos') {
      let id = `video-${++this.#videosCount}`;
      this.uploads.set(id, {
        ...JSON.parse(body.toString()),
        id,
        content: Buffer.alloc(0),
        size: Number(req.headers['x-upload-content-length']),
      });
      answer(null, 200, {
        Location: `${this.url}/parts/${id}`,
      });
    } else if (pathname === '/upload/youtube/v3/thumbnails/set') {
      if (this.coverError) {
        answer({
          error: {
            message: 'Refused',
            errors: [
              {
                reason: this.coverError,
              },
            ],
          },
        }, 403);
        return;
      }
      this.covers.set(searchParams.get('videoId'), body);
      answer({
        items: [],
      });
    } else if (pathname.endsWith('/youtube/v3/captions')) {
      this.#answerCaptions(req, searchParams.get('id'), body, answer);
    } else if (pathname.startsWith('/parts/')) {
      // A pause that is not over does not keep the finished tests running
      await new Promise((resolve) => setTimeout(resolve, this.partPause).unref());
      this.#savePart(pathname.split('/').pop(), req, body, answer);
    } else {
      this.#answerVideos(req.method, searchParams.get('id')?.split(',') || [], body, answer);
    }
  }

  /**
   * @param {URLSearchParams} params
   * @param {(data: any, status?: number) => void} answer
   */
  #answerToken(params, answer) {
    let isAllowed = params.get('grant_type') === 'refresh_token'
      ? params.get('refresh_token') === this.refreshToken
      : crypto.createHash('sha256').update(params.get('code_verifier')).digest('base64url') === this.#challenge;
    answer(isAllowed ? {
      access_token: this.#accessToken,
      expires_in: 3600,
      refresh_token: this.refreshToken,
      scope: 'https://www.googleapis.com/auth/youtube.force-ssl',
    } : {
      error: 'invalid_grant',
    }, isAllowed ? 200 : 400);
  }

  /**
   * @param {http.IncomingMessage} req
   * @param {string | null} deletedId
   * @param {Buffer} body
   * @param {(data: any, status?: number) => void} answer
   */
  #answerCaptions(req, deletedId, body, answer) {
    if (req.method === 'DELETE') {
      answer(null, this.captions.delete(deletedId) ? 204 : 404);
      return;
    }
    let boundary = req.headers['content-type'].split('boundary=')[1];
    let [data, content] = body.toString().split(`--${boundary}`).slice(1, 3).map((part) => {
      return part.slice(part.indexOf('\r\n\r\n') + 4, -2);
    });
    let { id, snippet } = JSON.parse(data);
    let isNew = req.method === 'POST';
    let refuse = (/** @type {string} */ reason, /** @type {number} */ status) => answer({
      error: {
        message: 'Refused',
        errors: [
          {
            reason,
          },
        ],
      },
    }, status);
    if (isNew && [...this.captions.values()].some(({ videoId, language }) => videoId === snippet.videoId && language === snippet.language)) {
      refuse('captionExists', 409);
    } else if (!isNew && !this.captions.has(id)) {
      refuse('captionNotFound', 404);
    } else {
      let newId = isNew ? `caption-${++this.#captionsCount}` : id;
      this.captions.set(newId, {
        ...isNew ? {
          videoId: snippet.videoId,
          language: snippet.language,
        } : this.captions.get(id),
        content,
      });
      answer({
        id: newId,
      });
    }
  }

  /**
   * @param {string} id
   * @param {http.IncomingMessage} req
   * @param {Buffer} part
   * @param {(data: any, status?: number, headers?: object) => void} answer
   */
  #savePart(id, req, part, answer) {
    let upload = this.uploads.get(id);
    let start = Number(req.headers['content-range'].match(/^bytes (\d+)-/)?.[1]);
    if (part.length && start !== upload.content.length) {
      answer(null, 400);
      return;
    }
    upload.content = Buffer.concat([upload.content, part]);
    if (part.length && this.lostConnections) {
      this.lostConnections--;
      req.socket.destroy();
      return;
    }
    if (upload.content.length < upload.size) {
      answer(null, part.length % PART_UNIT ? 400 : 308, upload.content.length ? {
        Range: `bytes=0-${upload.content.length - 1}`,
      } : {});
      return;
    }
    this.uploads.delete(id);
    this.videos.set(id, upload);
    answer({
      id,
      snippet: {
        ...upload.snippet,
        publishedAt: '2026-12-01T10:00:00Z',
      },
    });
  }

  /**
   * @param {string} method
   * @param {string[]} ids
   * @param {Buffer} body
   * @param {(data: any, status?: number) => void} answer
   */
  #answerVideos(method, ids, body, answer) {
    if (method === 'DELETE') {
      answer(null, this.videos.delete(ids[0]) ? 204 : 404);
      return;
    }
    if (method === 'PUT') {
      let { id, status } = JSON.parse(body.toString());
      this.videos.get(id).status = status;
      answer({});
      return;
    }
    answer({
      items: ids.filter((id) => this.videos.has(id)).map((id) => ({
        id,
        snippet: {
          thumbnails: {
            maxres: {
              url: `https://example.com/${id}/maxres.jpg`,
            },
          },
          ...this.videos.get(id).snippet,
        },
        status: {
          uploadStatus: this.uploadStatus,
          ...this.videos.get(id).status,
        },
        contentDetails: {
          duration: this.uploadStatus === 'processed' ? 'PT1M5S' : 'P0D',
        },
        processingDetails: {
          processingProgress: {
            partsTotal: '100',
            partsProcessed: String(this.progress * 100),
          },
        },
        fileDetails: {
          videoStreams: [
            {
              widthPixels: 1920,
              heightPixels: 1080,
            },
          ],
        },
      })),
    });
  }

}

export default FakeYouTube;
