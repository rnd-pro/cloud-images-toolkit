import path from 'path';
import { fillTpl } from '../../iso/fillTpl.js';
import { setImgUrls } from './setImgUrls.js';

/**
 * Bunny has no generated IDs, the file path is the ID.
 * It keeps the subfolders, so images with the same name do not overwrite each other
 * @param {string} imgPath
 * @param {CITConfig} cfg
 * @returns {string}
 */
function getStoragePath(imgPath, cfg) {
  return path.relative(cfg.imgSrcFolder, imgPath).split(path.sep).map(encodeURIComponent).join('/');
}

/** @type {CdnConnector} */
export const bunny = {
  name: 'Bunny.net',

  parseApiKey(apiKeyRaw) {
    let parts = apiKeyRaw.split(':');
    if (parts.length < 3) {
      throw new Error(
        'Bunny.net API key must be in format: storage_password:storage_zone:pull_zone_url'
      );
    }
  },

  applyDefaults(cfg) {
    let parts = (cfg.apiKey || '').split(':');
    let storageZone = parts[1] || '';
    let pullZoneUrl = parts.slice(2).join(':').replace(/\/+$/, '');
    cfg.projectId ||= storageZone;
    cfg.uploadUrlTemplate ??= 'https://storage.bunnycdn.com/{PROJECT}/{UID}';
    cfg.fetchUrlTemplate ??= 'https://storage.bunnycdn.com/{PROJECT}/{UID}';
    cfg.removeUrlTemplate ??= 'https://storage.bunnycdn.com/{PROJECT}/{UID}';
    setImgUrls(cfg, `${pullZoneUrl}/{UID}?width={VARIANT}`, `${pullZoneUrl}/{UID}`);
  },

  async upload({ bytes, imgPath, sha256, isIdUsed }, cfg, request) {
    let [storagePassword] = cfg.apiKey.split(':');
    let cdnId = getStoragePath(imgPath, cfg);
    if (isIdUsed(cdnId)) {
      // The same path would replace the image on published pages
      let { dir, name, ext } = path.posix.parse(cdnId);
      cdnId = path.posix.join(dir, `${name}-${sha256.slice(0, 8)}${ext}`);
    }

    let uploadUrl = fillTpl(cfg.uploadUrlTemplate, {
      PROJECT: cfg.projectId,
      UID: cdnId,
    });

    await request(uploadUrl, {
      method: 'PUT',
      headers: {
        'AccessKey': storagePassword,
        'Content-Type': 'application/octet-stream',
      },
      body: bytes,
    });

    return {
      cdnId,
      uploadDate: new Date().toISOString(),
    };
  },

  async fetchBlob({ cdnId }, cfg, request) {
    let [storagePassword] = cfg.apiKey.split(':');

    let fetchUrl = fillTpl(cfg.fetchUrlTemplate, {
      UID: cdnId,
      PROJECT: cfg.projectId,
    });

    let response = await request(fetchUrl, {
      method: 'GET',
      headers: {
        'AccessKey': storagePassword,
      },
    });

    return response.arrayBuffer();
  },

  async remove({ cdnId }, cfg, request) {
    let [storagePassword] = cfg.apiKey.split(':');

    let removeUrl = fillTpl(cfg.removeUrlTemplate, {
      UID: cdnId,
      PROJECT: cfg.projectId,
    });

    await request(removeUrl, {
      method: 'DELETE',
      headers: {
        'AccessKey': storagePassword,
      },
    }, [404]);
  },
};

export default bunny;
