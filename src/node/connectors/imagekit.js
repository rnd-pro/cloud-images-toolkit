import { fillTpl } from '../../iso/fillTpl.js';
import { setImgUrls } from './setImgUrls.js';

/** @type {CdnConnector} */
export const imagekit = {
  name: 'ImageKit',

  parseApiKey(apiKeyRaw) {
    let parts = apiKeyRaw.split(':');
    if (parts.length < 2) {
      throw new Error(
        'ImageKit API key must be in format: private_key:url_endpoint'
      );
    }
  },

  applyDefaults(cfg) {
    let parts = (cfg.apiKey || '').split(':');
    let urlEndpoint = parts.slice(1).join(':').replace(/\/+$/, '');
    cfg.projectId ||= urlEndpoint;
    cfg.uploadUrlTemplate ??= 'https://upload.imagekit.io/api/v1/files/upload';
    cfg.fetchUrlTemplate ??= '{PROJECT}/{UID}';
    cfg.removeUrlTemplate ??= 'https://api.imagekit.io/v1/files/{UID}';
    setImgUrls(cfg, '{PROJECT}/tr:w-{VARIANT}/{UID}', '{PROJECT}/{UID}');
  },

  async upload({ bytes, fileName }, cfg, request) {
    let [privateKey] = cfg.apiKey.split(':');
    let authHeader = 'Basic ' + Buffer.from(privateKey + ':').toString('base64');

    let formData = new FormData();
    formData.append('file', new File([bytes], fileName));
    formData.append('fileName', fileName);

    let response = await (await request(cfg.uploadUrlTemplate, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
      },
      body: formData,
    })).json();

    return {
      // Image URLs are built from the file path, the file ID is only for the API
      cdnId: response.filePath.replace(/^\//, ''),
      remoteId: response.fileId,
      uploadDate: response.createdAt,
    };
  },

  async fetchBlob({ cdnId }, cfg, request) {
    let fetchUrl = fillTpl(cfg.fetchUrlTemplate, {
      UID: cdnId,
      PROJECT: cfg.projectId,
    });

    let response = await request(fetchUrl, {
      method: 'GET',
    });

    return response.arrayBuffer();
  },

  async remove({ cdnId, remoteId }, cfg, request) {
    let [privateKey] = cfg.apiKey.split(':');
    let authHeader = 'Basic ' + Buffer.from(privateKey + ':').toString('base64');

    let removeUrl = fillTpl(cfg.removeUrlTemplate, {
      UID: remoteId || cdnId,
    });

    await request(removeUrl, {
      method: 'DELETE',
      headers: {
        'Authorization': authHeader,
      },
    }, [404]);
  },
};

export default imagekit;
