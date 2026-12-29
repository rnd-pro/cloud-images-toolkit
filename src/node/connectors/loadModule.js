import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

/** @param {string} value */
export let isModulePath = (value) => /^\.{1,2}[\\/]/.test(value) || path.isAbsolute(value);

/**
 * @param {string} modulePath - relative to the project folder
 * @param {string} name - what the module is, for the error texts
 * @param {string[]} requiredMethods
 * @returns {Promise<any>} the default export
 */
export async function loadModule(modulePath, name, requiredMethods) {
  let fullPath = path.resolve(modulePath);
  if (!fs.statSync(fullPath, {
    throwIfNoEntry: false,
  })?.isFile()) {
    throw new Error(`${name[0].toUpperCase()}${name.slice(1)} file not found: ${fullPath}`);
  }
  let { default: connector } = await import(pathToFileURL(fullPath).href);
  let missing = requiredMethods.filter((method) => typeof connector?.[method] !== 'function');
  if (missing.length) {
    throw new Error(`The default export of the ${name} ${modulePath} has no required methods: ${missing.join(', ')}`);
  }
  return connector;
}

export default loadModule;
