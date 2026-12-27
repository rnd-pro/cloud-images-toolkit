import fs from 'fs';
import { waitFor } from '../request.js';

/** A multiple of 256 KB, as the resumable uploads of Google need it */
const PART_SIZE = 8 * 1024 * 1024;

/** Pauses after a lost connection, in milliseconds. The number starts again when a part is uploaded */
const PAUSES = [1000, 2000, 4000, 8000, 16000];

/**
 * Addresses of the uploads that are not finished, so a new attempt goes on from the same place
 * @type {Map<string, string>}
 */
let startedUploads = new Map();

/**
 * @typedef {Object} PartsUpload
 * @property {string} id - the same file has the same one
 * @property {string} filePath
 * @property {number} fileSize
 * @property {() => Promise<string>} start - returns the address for the parts
 * @property {(url: string, init: { method: string, headers: Record<string, string>, body?: Uint8Array<ArrayBuffer> }) => Promise<Response>} send
 * @property {(progress: number) => void} onProgress - from 0 to 1
 */

/**
 * @param {Response} response - with the status 308 for an upload that is not finished
 * @returns {number} how many bytes are uploaded
 */
function getUploadedSize(response) {
  let [, last] = response.headers.get('range')?.match(/-(\d+)$/) || [];
  return last ? Number(last) + 1 : 0;
}

/**
 * Uploads a large file with the protocol of resumable uploads of Google
 * @param {PartsUpload} upload
 * @returns {Promise<Response>} the answer to the last part
 */
export async function uploadInParts({ id, filePath, fileSize, start, send, onProgress }) {
  let part = Buffer.alloc(Math.min(PART_SIZE, fileSize));
  let fails = 0;
  /**
   * How many bytes the service has. It is unknown after a lost connection, so it is asked first
   * @type {number | null}
   */
  let offset = startedUploads.has(id) ? null : 0;

  /** @param {Error} error */
  let pause = async (error) => {
    if (fails === PAUSES.length) {
      throw error;
    }
    await waitFor(PAUSES[fails++]);
    offset = null;
  };

  let file = await fs.promises.open(filePath);
  try {
    while (true) {
      // The user can delete the file to stop the upload
      await fs.promises.access(filePath);
      if (!startedUploads.has(id)) {
        startedUploads.set(id, await start());
        offset = 0;
      }
      let size = offset === null ? 0 : Math.min(part.length, fileSize - offset);
      if (size && (await file.read(part, 0, size, offset)).bytesRead < size) {
        throw new Error('The file was changed during the upload');
      }
      /** @type {Response} */
      let response;
      try {
        response = await send(startedUploads.get(id), {
          method: 'PUT',
          headers: {
            'Content-Range': size ? `bytes ${offset}-${offset + size - 1}/${fileSize}` : `bytes */${fileSize}`,
          },
          body: part.subarray(0, size),
        });
      } catch (error) {
        if (error.isFinal) {
          startedUploads.delete(id);
          throw error;
        }
        await pause(error);
        continue;
      }
      if (response.ok) {
        startedUploads.delete(id);
        onProgress(1);
        return response;
      }
      await response.body?.cancel();
      if (response.status === 308) {
        let uploadedSize = getUploadedSize(response);
        let isGrown = uploadedSize > (offset ?? -1);
        if (isGrown) {
          fails = offset === null ? fails : 0;
          offset = uploadedSize;
          onProgress(offset / fileSize);
          continue;
        }
      } else if (response.status < 500) {
        // The address is too old, the upload starts again
        startedUploads.delete(id);
      }
      await pause(new Error(`The service does not take the file: HTTP ${response.status}`));
    }
  } finally {
    await file.close();
  }
}

export default uploadInParts;
