import fs from 'fs';
import path from 'path';
import { writeFileSafely } from './files.js';

const SAVE_DELAY = 500;

/** @typedef {Object<string, CloudImageDescriptor>} CloudImages */

/**
 * @param {any} value
 * @returns {boolean}
 */
function isObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {string} filePath
 * @returns {CloudImages}
 */
function readImages(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let advice = 'CIT does not upload images and does not change this file until it is fixed. Fix it or restore it from git, then restart CIT.';
  // JSON strings have no real line breaks, so this can not be a part of an image description
  if (/^<{7}/m.test(content)) {
    throw new Error(`The sync data file has unresolved git conflicts: ${filePath}. ${advice}`);
  }
  let images;
  try {
    images = JSON.parse(content);
  } catch (error) {
    throw new Error(`The sync data file is damaged: ${filePath} (${error.message}). ${advice}`);
  }
  if (!isObject(images) || !Object.values(images).every(isObject)) {
    throw new Error(`The sync data file has a wrong format: ${filePath}. ${advice}`);
  }
  return images;
}

/**
 * @param {CloudImages} images
 * @returns {boolean}
 */
function isSorted(images) {
  return Object.keys(images).every((key, i, keys) => !i || keys[i - 1] < key);
}

/**
 * CIT 1.x wrote images in the order of uploading and without hashes
 * @param {CloudImages} images
 * @returns {boolean}
 */
function isOldFormat(images) {
  let list = Object.values(images);
  return list.length > 0 && (!isSorted(images) || !list.some(({ sha256 }) => sha256));
}

/**
 * @param {string} filePath
 * @returns {string} empty if there is no file
 */
function getStamp(filePath) {
  let stat = fs.statSync(filePath, {
    throwIfNoEntry: false,
  });
  return stat ? `${stat.ino}:${stat.mtimeMs}:${stat.size}` : '';
}

/**
 * The only place that reads and writes the sync data file of a collection.
 * Changes are saved together, and a file edited by someone else in the meantime keeps those edits
 */
export class SyncData {

  /** @type {Map<string, SyncData>} */
  static #instances = new Map();

  /**
   * @param {CITConfig} cfg
   * @returns {SyncData}
   */
  static get({ syncDataPath }) {
    let key = path.resolve(syncDataPath);
    if (!this.#instances.has(key)) {
      this.#instances.set(key, new SyncData(syncDataPath));
    }
    return this.#instances.get(key);
  }

  static saveAll() {
    this.#instances.forEach((syncData) => syncData.#trySave());
  }

  /** @type {string} */
  #path;
  /** @type {string | null} */
  #stamp = null;
  /** @type {CloudImages} */
  #images = {};
  /** @type {((images: CloudImages) => void)[]} */
  #changes = [];
  /** @type {ReturnType<typeof setTimeout> | null} */
  #saveTimer = null;
  #isOldFormat = false;

  /** Tells if the file has to be written in the right order */
  isSorted = true;

  /** @param {string} filePath */
  constructor(filePath) {
    this.#path = filePath;
  }

  /**
   * @returns {Readonly<CloudImages>} current data, use `update()` to change it
   */
  read() {
    let stamp = getStamp(this.#path);
    if (stamp === this.#stamp) {
      return this.#images;
    }
    if (!stamp && this.#stamp) {
      // Without this check all local images would be uploaded again
      throw new Error(`The sync data file is missing: ${this.#path}. Restore it, or restart CIT to start with an empty collection.`);
    }
    let images = stamp ? readImages(this.#path) : {};
    this.isSorted = isSorted(images);
    this.#isOldFormat = isOldFormat(images);
    this.#changes.forEach((change) => change(images));
    this.#images = images;
    this.#stamp = stamp;
    return images;
  }

  /**
   * @param {(images: CloudImages) => void} change - can be applied again if the file was edited outside of CIT
   */
  update(change) {
    change(this.read());
    this.#changes.push(change);
    this.#saveTimer ??= setTimeout(() => this.#trySave(), SAVE_DELAY);
  }

  /** Writes the collected changes now */
  save() {
    clearTimeout(this.#saveTimer);
    this.#saveTimer = null;
    if (!this.#changes.length) {
      return;
    }
    let images = this.read();
    this.#backupOldFormat();
    let sortedImages = Object.fromEntries(Object.keys(images).sort().map((imgPath) => [imgPath, images[imgPath]]));
    writeFileSafely(this.#path, JSON.stringify(sortedImages, null, 2));
    this.#images = sortedImages;
    this.#changes = [];
    this.#stamp = getStamp(this.#path);
    this.isSorted = true;
    this.#isOldFormat = false;
  }

  #backupOldFormat() {
    let backupPath = `${this.#path}.v1-backup`;
    if (this.#isOldFormat && !fs.existsSync(backupPath)) {
      fs.copyFileSync(this.#path, backupPath);
      console.log(`🟡 Sync data is converted for CIT 2: ${this.#path}. Backup: ${backupPath}`);
    }
  }

  #trySave() {
    try {
      this.save();
    } catch (error) {
      console.error(`🔴 Changes are not saved. ${error.message}`);
    }
  }

}

process.on('exit', () => SyncData.saveAll());

export default SyncData;
