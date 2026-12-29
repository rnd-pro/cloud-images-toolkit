import { fillTpl } from '../../iso/fillTpl.js';
import { ConfigError } from '../ConfigError.js';

const REQUIRED_FIELDS = [
  'projectId',
  'imgUrlTemplate',
  'uploadUrlTemplate',
  'fetchUrlTemplate',
  'removeUrlTemplate',
];

/**
 * @param {CITConfig} cfg
 * @param {string} urlTemplate
 * @param {string} [cdnId]
 * @returns {string}
 */
function getUrl(cfg, urlTemplate, cdnId = '') {
  return fillTpl(urlTemplate, {
    UID: cdnId,
    PROJECT: cfg.projectId,
  });
}

/** @param {CITConfig} cfg */
function getHeaders(cfg) {
  return {
    'Authorization': `Bearer ${cfg.apiKey}`,
  };
}

/**
 * Used when the config has no `cdn` field: all URLs come from the config, the API is the same as in Cloudflare Images
 * @type {CdnConnector}
 */
export const custom = {
  name: 'Custom URLs',

  applyDefaults(cfg) {
    let missing = REQUIRED_FIELDS.filter((field) => !(field in cfg));
    if (missing.length) {
      throw ConfigError.missing(missing);
    }
  },

  async upload({ bytes, fileName, imgPath }, cfg, request) {
    let formData = new FormData();
    formData.append('file', new File([bytes], fileName));
    formData.append('metadata', JSON.stringify({
      localPath: imgPath,
    }));
    let { result } = await (await request(getUrl(cfg, cfg.uploadUrlTemplate), {
      method: 'POST',
      headers: getHeaders(cfg),
      body: formData,
    })).json();
    return {
      cdnId: result?.id,
      uploadDate: result?.uploaded,
    };
  },

  async fetchBlob({ cdnId }, cfg, request) {
    return (await request(getUrl(cfg, cfg.fetchUrlTemplate, cdnId), {
      method: 'GET',
      headers: getHeaders(cfg),
    })).arrayBuffer();
  },

  async remove({ cdnId }, cfg, request) {
    await request(getUrl(cfg, cfg.removeUrlTemplate, cdnId), {
      method: 'DELETE',
      headers: getHeaders(cfg),
    }, [404]);
  },
};

export default custom;
