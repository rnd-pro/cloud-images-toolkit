import fs from 'fs';
import path from 'path';
import { Activity } from './Activity.js';
import { getFileHash } from './files.js';
import { waitFor } from './request.js';

/** A file that did not change for this time is complete: programs write videos for minutes */
const QUIET_TIME = 5000;

/**
 * @param {string} filePath
 * @returns {Promise<fs.Stats>}
 */
async function waitForCompleteFile(filePath) {
  while (true) {
    let stat = await fs.promises.stat(filePath);
    // Copied files keep the old modification time, but not this one
    let rest = QUIET_TIME - (Date.now() - stat.ctimeMs);
    if (rest <= 0) {
      return stat;
    }
    await waitFor(rest);
  }
}

/** @type {FileKind} */
export const VIDEO_FILES = {
  // One finished video is better than several half-uploaded ones
  uploadsLimit: 1,
  isChangeConfirmed: true,

  async open({ cfg, videoConnector }, imgPath) {
    let { size: fileSize } = await waitForCompleteFile(imgPath);
    if (!fileSize) {
      throw Object.assign(new Error('The file is empty'), {
        isFinal: true,
      });
    }
    let sha256 = await getFileHash(imgPath);
    let { name, ext } = path.parse(imgPath);
    let activity = Activity.get(cfg);
    return {
      sha256,
      info: {
        imageName: name + ext,
        srcFormat: ext.slice(1).toUpperCase(),
        fileSize,
      },
      async upload({ image }) {
        /** @type {VideoVisibility} */
        let visibility = image?.visibility || 'unlisted';
        let { cdnId, uploadDate } = await videoConnector.upload({
          filePath: imgPath,
          fileSize,
          sha256,
          title: name,
          alt: image?.alt || '',
          tags: image?.tags || [],
          visibility,
          oldId: image?.cdnId,
          onProgress: (progress) => activity.setProgress(imgPath, progress),
        }, cfg, activity.request);
        return {
          cdnId,
          uploadDate: uploadDate || new Date().toISOString(),
          sha256,
          visibility,
          state: 'processing',
          // They belong to the previous video, the service tells the new ones after the processing
          error: undefined,
          duration: undefined,
          width: undefined,
          height: undefined,
          aspectRatio: undefined,
          posterUrl: undefined,
          fileUrl: undefined,
        };
      },
    };
  },
};

export default VIDEO_FILES;
