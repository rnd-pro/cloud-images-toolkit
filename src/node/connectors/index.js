import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { bunny } from './bunny.js';
import { cloudflare } from './cloudflare.js';
import { cloudinary } from './cloudinary.js';
import { custom } from './custom.js';
import { imagekit } from './imagekit.js';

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
 * @param {string} modulePath
 * @returns {Promise<CdnConnector>}
 */
async function loadConnector(modulePath) {
  let fullPath = path.resolve(modulePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`CDN connector file not found: ${fullPath}`);
  }
  let { default: connector } = await import(pathToFileURL(fullPath).href);
  let missing = REQUIRED_METHODS.filter((name) => typeof connector?.[name] !== 'function');
  if (missing.length) {
    throw new Error(`The default export of the CDN connector ${modulePath} has no required methods: ${missing.join(', ')}`);
  }
  return connector;
}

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
  if (/^\.{1,2}[\\/]/.test(cdn) || path.isAbsolute(cdn)) {
    return loadConnector(cdn);
  }
  throw new Error(`Unknown CDN connector: "${cdn}". Supported: ${BUILT_IN_CDNS.join(', ')}, or a path to a connector module, such as ./my-cdn.js`);
}
