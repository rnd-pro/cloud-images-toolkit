import crypto from 'crypto';
import { once } from 'events';
import http from 'http';

const LIBRARY = '123';
const KEY = 'library-key';

/**
 * @typedef {Object} FakeStreamVideo
 * @property {string} guid
 * @property {string} title
 * @property {number} status
 * @property {string} thumbnailFileName
 * @property {boolean} hasMP4Fallback
 * @property {string} availableResolutions
 */

/** Bunny Stream on this computer: one library with resumable uploads */
export class FakeBunnyStream {

  /** @type {Map<string, FakeStreamVideo>} */
  videos = new Map();
  /** Uploaded files by the IDs of the videos
   * @type {Map<string, Buffer>} */
  files = new Map();
  /** Covers by the IDs of the videos
   * @type {Map<string, Buffer>} */
  covers = new Map();
  /** Subtitles by their addresses in the API
   * @type {Map<string, { srclang: string, label: string, content: string }>} */
  captions = new Map();
  /** @type {string[]} */
  requests = [];
  /** Connections that are lost after the next parts. The parts are saved */
  lostConnections = 0;
  /** Status of the uploaded videos */
  status = 4;
  hasMP4Fallback = true;
  key = KEY;
  /** @type {Map<string, number>} */
  #sizes = new Map();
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

  /** @returns {VideoConfig} */
  get config() {
    return {
      service: 'bunny',
      libraryId: LIBRARY,
      host: this.url,
      apiUrl: this.url,
    };
  }

  /**
   * Adds a video that is already processed
   * @param {Partial<FakeStreamVideo>} [data]
   * @returns {string} its ID
   */
  addVideo(data) {
    let guid = crypto.randomUUID();
    this.videos.set(guid, {
      guid,
      title: 'Video',
      status: this.status,
      thumbnailFileName: 'thumbnail.jpg',
      hasMP4Fallback: this.hasMP4Fallback,
      availableResolutions: '360p,720p,1080p',
      ...data,
    });
    return guid;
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
    this.requests.push(`${req.method} ${pathname}`);
    let [, folder, ...parts] = pathname.split('/');
    if (folder === 'tusupload') {
      this.#answerUpload(req, body, answer);
    } else if (folder !== 'library') {
      this.answerFile(pathname, req, res);
    } else if (req.headers.accesskey !== this.key) {
      answer(null, 401);
    } else if (parts[0] !== LIBRARY) {
      answer(null, 404);
    } else {
      this.#answerApi(req.method, parts.slice(2), searchParams, body, answer);
    }
  }

  /**
   * A public address of a video
   * @param {string} pathname
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   */
  answerFile(pathname, req, res) {
    res.writeHead(404);
    res.end();
  }

  /**
   * @param {http.IncomingMessage} req
   * @param {Buffer} body
   * @param {(data: any, status?: number, headers?: object) => void} answer
   */
  #answerUpload({ method, headers, socket }, body, answer) {
    let id = String(headers.videoid);
    let expires = Number(headers.authorizationexpire);
    let signature = crypto.createHash('sha256').update(`${LIBRARY}${this.key}${expires}${id}`).digest('hex');
    if (headers.authorizationsignature !== signature || expires * 1000 < Date.now()) {
      answer(null, 401);
      return;
    }
    if (method === 'POST') {
      this.#sizes.set(id, Number(headers['upload-length']));
      this.files.set(id, Buffer.alloc(0));
      answer(null, 201, {
        Location: `/tusupload/${id}`,
      });
      return;
    }
    let file = this.files.get(id);
    if (!file) {
      answer(null, 404);
      return;
    }
    if (method === 'PATCH') {
      if (Number(headers['upload-offset']) !== file.length) {
        answer(null, 409);
        return;
      }
      file = Buffer.concat([file, body]);
      this.files.set(id, file);
      if (file.length === this.#sizes.get(id)) {
        this.videos.get(id).status = this.status;
      }
      if (this.lostConnections) {
        this.lostConnections--;
        socket.destroy();
        return;
      }
    }
    answer(null, method === 'PATCH' ? 204 : 200, {
      'Upload-Offset': String(file.length),
    });
  }

  /** @param {FakeStreamVideo} video */
  #getModel(video) {
    let isReady = video.status === 4;
    return {
      ...video,
      length: isReady ? 65 : 0,
      width: isReady ? 1920 : 0,
      height: isReady ? 1080 : 0,
      encodeProgress: isReady ? 100 : 40,
      transcodingMessages: video.status === 5 ? [
        {
          level: 3,
          message: 'The file has no video',
        },
      ] : [],
    };
  }

  /**
   * @param {string} method
   * @param {string[]} parts - after the address of the videos
   * @param {URLSearchParams} params
   * @param {Buffer} body
   * @param {(data: any, status?: number) => void} answer
   */
  #answerApi(method, [guid, resource, language], params, body, answer) {
    if (!guid && method === 'POST') {
      let id = this.addVideo({
        ...JSON.parse(body.toString()),
        status: 0,
      });
      answer(this.#getModel(this.videos.get(id)));
    } else if (!guid) {
      let size = Number(params.get('itemsPerPage'));
      let start = (Number(params.get('page') || 1) - 1) * size;
      answer({
        totalItems: this.videos.size,
        items: [...this.videos.values()].slice(start, start + size).map((video) => this.#getModel(video)),
      });
    } else if (!this.videos.has(guid)) {
      answer({
        message: 'Not found',
      }, 404);
    } else if (resource === 'thumbnail') {
      this.covers.set(guid, body);
      this.videos.get(guid).thumbnailFileName = 'thumbnail_1.jpg';
      answer({
        success: true,
      });
    } else if (resource === 'captions') {
      this.#answerCaptions(method, `${guid}/${language}`, body, answer);
    } else if (method === 'DELETE') {
      this.videos.delete(guid);
      this.files.delete(guid);
      answer({
        success: true,
      });
    } else {
      answer(this.#getModel(this.videos.get(guid)));
    }
  }

  /**
   * @param {string} method
   * @param {string} id
   * @param {Buffer} body
   * @param {(data: any, status?: number) => void} answer
   */
  #answerCaptions(method, id, body, answer) {
    if (method === 'DELETE') {
      answer(null, this.captions.delete(id) ? 200 : 404);
      return;
    }
    let { captionsFile, ...data } = JSON.parse(body.toString());
    this.captions.set(id, {
      ...data,
      content: Buffer.from(captionsFile, 'base64').toString(),
    });
    answer({
      success: true,
    });
  }

}

export default FakeBunnyStream;
