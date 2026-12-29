import { bunny } from './bunny.js';
import { cloudflare } from './cloudflare.js';
import { cloudinary } from './cloudinary.js';
import { custom } from './custom.js';
import { imagekit } from './imagekit.js';
import { isModulePath, loadModule } from './loadModule.js';

const REQUIRED_METHODS = ['upload', 'fetchBlob', 'remove'];

/** @type {Object<string, CdnConnector>} */
const connectors = {
  cloudflare,
  cloudinary,
  imagekit,
  bunny,
};

export const BUILT_IN_CDNS = Object.keys(connectors);

/**
 * @param {Partial<CITConfig>} cfg
 * @returns {Promise<CdnConnector>}
 */
export async function resolveConnector({ cdn }) {
  if (!cdn) {
    return custom;
  }
  if (Object.hasOwn(connectors, cdn)) {
    return connectors[cdn];
  }
  if (isModulePath(cdn)) {
    return loadModule(cdn, 'CDN connector', REQUIRED_METHODS);
  }
  throw new Error(`Unknown CDN connector: "${cdn}". Supported: ${BUILT_IN_CDNS.join(', ')}, or a path to a connector module, such as ./my-cdn.js`);
}
