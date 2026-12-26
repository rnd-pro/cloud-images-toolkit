import { ConfigError } from '../ConfigError.js';
import { custom } from './custom.js';

const API_URL = 'https://api.cloudflare.com/client/v4/accounts/{PROJECT}/images/v1';

/** @type {CdnConnector} */
export const cloudflare = {
  ...custom,
  name: 'Cloudflare Images',

  parseApiKey(apiKeyRaw) {
    if (!apiKeyRaw) {
      throw new Error('Cloudflare API key is empty');
    }
  },

  applyDefaults(cfg) {
    if (!cfg.projectId) {
      throw new ConfigError('Missing required field in cit-config.json: projectId, it is your Cloudflare account ID', {
        projectId: 'This field is required, it is your Cloudflare account ID',
      });
    }
    cfg.uploadUrlTemplate ??= API_URL;
    cfg.fetchUrlTemplate ??= `${API_URL}/{UID}/blob`;
    cfg.removeUrlTemplate ??= `${API_URL}/{UID}`;
    cfg.imgUrlTemplate ??= 'https://imagedelivery.net/{PROJECT}/{UID}/{VARIANT}';
    if (cfg.imgUrlTemplate.includes('imagedelivery.net/{PROJECT}/')) {
      // The account hash is not the account ID, and the ID is all that CIT knows
      console.log('🟡 Images are uploaded, but their URLs do not work without your Cloudflare account hash. Find it in the Cloudflare Images dashboard and add to cit-config.json: "imgUrlTemplate": "https://imagedelivery.net/<ACCOUNT_HASH>/{UID}/{VARIANT}"');
    }
  },
};

export default cloudflare;
