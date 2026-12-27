import { once } from 'events';
import http from 'http';

/** @typedef {(data: any, status?: number, headers?: Record<string, string>) => void} Answer */

/** A video service on this computer with resumable uploads */
export class FakeVideoService {

  /** Uploaded files by the IDs of the videos
   * @type {Map<string, Buffer>} */
  files = new Map();
  /** @type {string[]} */
  requests = [];
  /** Connections that are lost after the next parts. The parts are saved */
  lostConnections = 0;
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

  /**
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   */
  async #respond(req, res) {
    let url = new URL(req.url, this.url);
    let body;
    try {
      body = Buffer.concat(await Array.fromAsync(req));
    } catch {
      return;
    }
    this.requests.push(`${req.method} ${url.pathname}`);
    this.respond(req, res, url, body, (data, status = 200, headers = {}) => {
      res.writeHead(status, headers);
      res.end(data && JSON.stringify(data));
    });
  }

  /**
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   * @param {URL} url
   * @param {Buffer} body
   * @param {Answer} answer
   */
  respond(req, res, url, body, answer) {
    answer(null, 404);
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
   * The whole file is there
   * @param {string} id
   */
  finishUpload(id) {}

  /**
   * @param {string} id
   * @param {http.IncomingMessage} req
   */
  startUpload(id, { headers }) {
    this.#sizes.set(id, Number(headers['upload-length']));
    this.files.set(id, Buffer.alloc(0));
  }

  /**
   * @param {string} id
   * @param {http.IncomingMessage} req
   * @param {Buffer} body
   * @param {Answer} answer
   */
  answerPart(id, { method, headers, socket }, body, answer) {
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
        this.finishUpload(id);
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

}

export default FakeVideoService;
