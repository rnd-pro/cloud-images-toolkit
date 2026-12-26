import path from 'path';
import { fillTpl } from '../../iso/fillTpl.js';
import { getContentHash } from '../files.js';
import { request } from '../request.js';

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
    let pullZoneUrl = parts.slice(2).join(':');
    cfg.projectId ||= storageZone;
    cfg.uploadUrlTemplate ??= 'https://storage.bunnycdn.com/{PROJECT}/{UID}';
    cfg.fetchUrlTemplate ??= 'https://storage.bunnycdn.com/{PROJECT}/{UID}';
    cfg.removeUrlTemplate ??= 'https://storage.bunnycdn.com/{PROJECT}/{UID}';
    cfg.imgUrlTemplate ??= pullZoneUrl + '/{UID}?width={VARIANT}';
    cfg.previewUrlTemplate ??= cfg.imgUrlTemplate;
  },

  async upload(imgBytes, fileName, cfg, imgPath, isIdUsed) {
    let [storagePassword] = cfg.apiKey.split(':');
    let cdnId = getStoragePath(imgPath, cfg);
    if (isIdUsed(cdnId)) {
      // The same path would replace the image on published pages
      let { dir, name, ext } = path.posix.parse(cdnId);
      cdnId = path.posix.join(dir, `${name}-${getContentHash(imgBytes).slice(0, 8)}${ext}`);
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
      body: new Uint8Array(imgBytes),
    });

    return {
      cdnId,
      uploadDate: new Date().toISOString(),
    };
  },

  async fetchBlob(cdnId, cfg) {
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

  async remove(cdnId, cfg) {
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
