import fs from 'fs';
import { waitFor } from '../request.js';

/** A multiple of 256 KB, as the resumable uploads of Google need it */
const PART_SIZE = 8 * 1024 * 1024;

/** Pauses after a lost connection, in milliseconds. The number starts again when a part is uploaded */
const PAUSES = [1000, 2000, 4000, 8000, 16000];

/** The service does not know the upload any more */
const EXPIRED_STATUSES = [401, 404, 410];

/**
 * An upload that the service has started
 * @typedef {Object} UploadSession
 * @property {string} url
 * @property {Record<string, string>} [headers] - for all requests of this upload
 * @property {string} [videoId] - if the service gives it before the upload
 */

/** @typedef {{ method: string, headers: Record<string, string>, body?: Uint8Array<ArrayBuffer> }} PartRequest */

/**
 * The language of a service for uploads in parts
 * @typedef {Object} PartsProtocol
 * @property {(offset: number, size: number, fileSize: number) => PartRequest} createPart
 * @property {(fileSize: number) => PartRequest} createQuestion - asks how many bytes are uploaded
 * @property {(response: Response, fileSize: number) => { isDone: boolean, uploadedSize?: number }} read - without the size the answer is an error
 */

/**
 * @typedef {Object} PartsUpload
 * @property {string} id - the same file has the same one
 * @property {string} filePath
 * @property {number} fileSize
 * @property {PartsProtocol} protocol
 * @property {() => Promise<UploadSession>} start
 * @property {(url: string, init: PartRequest) => Promise<Response>} send
 * @property {(session: UploadSession) => Promise<void>} [cancel] - the upload will not go on
 * @property {(progress: number) => void} onProgress - from 0 to 1
 */

/**
 * Uploads that are not finished, so a new attempt goes on from the same place
 * @type {Map<string, UploadSession>}
 */
let sessions = new Map();

/** @type {PartsProtocol} */
export const GOOGLE_PARTS = {
  createPart: (offset, size, fileSize) => ({
    method: 'PUT',
    headers: {
      'Content-Range': `bytes ${offset}-${offset + size - 1}/${fileSize}`,
    },
  }),
  createQuestion: (fileSize) => ({
    method: 'PUT',
    headers: {
      'Content-Range': `bytes */${fileSize}`,
    },
  }),
  read(response) {
    if (response.status !== 308) {
      return {
        isDone: response.ok,
      };
    }
    let [, last] = response.headers.get('range')?.match(/-(\d+)$/) || [];
    return {
      isDone: false,
      uploadedSize: last ? Number(last) + 1 : 0,
    };
  },
};

/**
 * The open protocol of resumable uploads, version 1.0.0
 * @type {PartsProtocol}
 */
export const TUS_PARTS = {
  createPart: (offset) => ({
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/offset+octet-stream',
      'Upload-Offset': String(offset),
    },
  }),
  createQuestion: () => ({
    method: 'HEAD',
    headers: {},
  }),
  read(response, fileSize) {
    let offset = response.ok && response.headers.get('upload-offset');
    return offset ? {
      isDone: Number(offset) === fileSize,
      uploadedSize: Number(offset),
    } : {
      isDone: false,
    };
  },
};

/**
 * @param {PartsUpload} upload
 * @returns {Promise<{ response: Response, session: UploadSession }>} the answer to the last part
 */
export async function uploadInParts({ id, filePath, fileSize, protocol, start, send, cancel, onProgress }) {
  let part = Buffer.alloc(Math.min(PART_SIZE, fileSize));
  let fails = 0;
  /**
   * How many bytes the service has. It is unknown after a lost connection, so it is asked first
   * @type {number | null}
   */
  let offset = sessions.has(id) ? null : 0;

  let forget = async () => {
    let session = sessions.get(id);
    sessions.delete(id);
    if (session) {
      await cancel?.(session);
    }
  };

  /** @param {Error} error */
  let pause = async (error) => {
    if (fails === PAUSES.length) {
      // The next attempt can go on from here
      throw Object.assign(error, {
        isPaused: true,
      });
    }
    await waitFor(PAUSES[fails++]);
    offset = null;
  };

  let file = await fs.promises.open(filePath);
  try {
    while (true) {
      // The user can delete the file to stop the upload
      await fs.promises.access(filePath);
      if (!sessions.has(id)) {
        sessions.set(id, await start());
        offset = 0;
      }
      let session = sessions.get(id);
      let size = offset === null ? 0 : Math.min(part.length, fileSize - offset);
      if (size && (await file.read(part, 0, size, offset)).bytesRead < size) {
        throw new Error('The file was changed during the upload');
      }
      let { method, headers } = size ? protocol.createPart(offset, size, fileSize) : protocol.createQuestion(fileSize);
      /** @type {Response} */
      let response;
      try {
        response = await send(session.url, {
          method,
          headers: {
            ...session.headers,
            ...headers,
          },
          ...(size && {
            body: part.subarray(0, size),
          }),
        });
      } catch (error) {
        if (error.isFinal) {
          throw error;
        }
        await pause(error);
        continue;
      }
      let { isDone, uploadedSize } = protocol.read(response, fileSize);
      if (isDone) {
        sessions.delete(id);
        onProgress(1);
        return {
          response,
          session,
        };
      }
      await response.body?.cancel();
      if (uploadedSize > (offset ?? -1)) {
        fails = offset === null ? fails : 0;
        offset = uploadedSize;
        onProgress(offset / fileSize);
        continue;
      }
      if (EXPIRED_STATUSES.includes(response.status)) {
        await forget();
      }
      await pause(new Error(`The service does not take the file: HTTP ${response.status}`));
    }
  } catch (error) {
    if (!error.isPaused) {
      await forget();
    }
    throw error;
  } finally {
    await file.close();
  }
}

export default uploadInParts;
