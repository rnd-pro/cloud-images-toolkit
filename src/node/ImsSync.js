import fs from 'fs';
import path from 'path';
import { configs, getCollection } from './CFG.js';
import { checkDir, writeFileSafely } from './files.js';

/** @type {Record<string, ReturnType<typeof setTimeout>>} */
let watchTimeouts = {};

/**
 * @param {CITConfig} cfg
 * @param {string[]} names - folders and the name of the file without the extension
 * @returns {string}
 */
export function getDescriptorPath(cfg, ...names) {
  if (!cfg.imsDataFolder) {
    throw new Error('Set "imsDataFolder" in cit-config.json to save widgets');
  }
  let wrongName = names.find((name) => !name || ['.', '..'].includes(name) || path.basename(name) !== name);
  if (wrongName !== undefined) {
    throw new Error(`Invalid IMS descriptor name: ${wrongName}`);
  }
  return `${cfg.imsDataFolder}/${names.join('/')}.json`.replaceAll('//', '/');
}

/**
 * @param {string} filePath
 * @returns {any}
 */
export function readDescriptor(filePath) {
  let data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (data?.constructor !== Object) {
    throw new Error('It is not an object');
  }
  return data;
}

/**
 * @param {CITConfig} cfg
 * @param {string} filePath
 * @param {any} data
 */
export function writeDescriptor(cfg, filePath, data) {
  writeFileSafely(filePath, cfg.imsDataMinify === false ? JSON.stringify(data, null, 2) : JSON.stringify(data));
}

export class ImsSync {

  /**
   * @param {number} [collectionIndex=0]
   * @returns {Record<string, WidgetFile>} files by their hash
   */
  static getFiles(collectionIndex = 0) {
    let folder = configs[collectionIndex]?.imsDataFolder;
    if (!folder || !fs.existsSync(folder)) {
      return {};
    }
    let files = fs.readdirSync(folder, {
      withFileTypes: true,
    }).filter((file) => file.isFile() && file.name.endsWith('.json'));
    return Object.fromEntries(files.map(({ name }) => {
      let filePath = path.join(folder, name);
      /** @type {WidgetFile} */
      let widgetFile = {
        date: fs.statSync(filePath).mtime.toISOString(),
      };
      try {
        widgetFile.data = readDescriptor(filePath);
      } catch (err) {
        widgetFile.error = err.message;
      }
      return [name.replace('.json', ''), widgetFile];
    }));
  }

  /**
   * @param {number} [collectionIndex=0]
   * @returns {Object<string, any>}
   */
  static getList(collectionIndex = 0) {
    let result = {};
    for (let [hash, { data, error }] of Object.entries(ImsSync.getFiles(collectionIndex))) {
      if (error) {
        console.error(`Error parsing IMS json ${hash}.json: `, error);
      } else {
        result[hash] = data;
      }
    }
    return result;
  }

  /**
   * Starts IMS watchers for all collections.
   * Deduplicates shared folders to avoid double-watching.
   * @param {Function} onUpdateCallback
   */
  static startAll(onUpdateCallback) {
    /** @type {Set<string>} */
    let watchedFolders = new Set();

    for (let cfg of configs) {
      if (!cfg.imsDataFolder) continue;

      if (!fs.existsSync(cfg.imsDataFolder)) {
        checkDir(cfg.imsDataFolder + '/tmp.json');
      }

      let folder = cfg.imsDataFolder;
      if (watchedFolders.has(folder)) continue;
      watchedFolders.add(folder);

      // Stories are in subfolders
      fs.watch(folder, {
        recursive: true,
      }, (eventType, fileName) => {
        if (fileName && fileName.endsWith('.json')) {
          clearTimeout(watchTimeouts[folder]);
          watchTimeouts[folder] = setTimeout(() => {
            if (onUpdateCallback) onUpdateCallback();
          }, 300);
        }
      });
    }
  }

  /** @deprecated Use startAll() */
  static start(onUpdateCallback) {
    ImsSync.startAll(onUpdateCallback);
  }

  /**
   * @param {string} hash
   * @param {any} data
   * @param {CollectionId} [collectionIndex=0]
   */
  static save(hash, data, collectionIndex = 0) {
    let { cfg } = getCollection(collectionIndex);
    writeDescriptor(cfg, getDescriptorPath(cfg, hash), data);
  }

  /**
   * @param {string} hash
   * @param {CollectionId} [collectionIndex=0]
   */
  static delete(hash, collectionIndex = 0) {
    let { cfg } = getCollection(collectionIndex);
    fs.rmSync(getDescriptorPath(cfg, hash), {
      force: true,
    });
  }

}

export default ImsSync;
