import fs from 'fs';
import { CDN_REQUESTS_LIMIT, uploadToCdn } from './cdn.js';
import { getContentHash } from './files.js';
import { getFileInfo } from './getFileInfo.js';

/** @type {FileKind} */
export const IMAGE_FILES = {
  uploadsLimit: CDN_REQUESTS_LIMIT,
  isChangeConfirmed: false,

  async open(collection, imgPath) {
    let bytes = await fs.promises.readFile(imgPath);
    let sha256 = getContentHash(bytes);
    let info = getFileInfo(imgPath, bytes);
    return {
      sha256,
      info,
      upload: async ({ isIdUsed }) => ({
        ...await uploadToCdn(collection, {
          bytes,
          fileName: info.imageName,
          imgPath,
          sha256,
          isIdUsed,
        }),
        sha256,
      }),
    };
  },
};

export default IMAGE_FILES;
