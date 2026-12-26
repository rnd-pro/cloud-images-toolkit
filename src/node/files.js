import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

/** @type {Map<string, { stamp: string, sha256: string }>} */
let knownHashes = new Map();

/** @param {string} fullPath */
export function checkDir(fullPath) {
  fs.mkdirSync(path.dirname(fullPath), {
    recursive: true,
  });
}

/**
 * The file appears with the complete content or does not change at all, also when the process is stopped
 * @param {string} filePath
 * @param {string | Uint8Array} content
 */
export function writeFileSafely(filePath, content) {
  checkDir(filePath);
  let targetPath = fs.existsSync(filePath) ? fs.realpathSync(filePath) : filePath;
  let tmpPath = `${targetPath}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmpPath, content, {
      flush: true,
    });
    fs.renameSync(tmpPath, targetPath);
  } catch (error) {
    fs.rmSync(tmpPath, {
      force: true,
    });
    throw error;
  }
}

/**
 * @param {string} folder
 * @param {string} filePath
 * @returns {boolean}
 */
export function isInsideFolder(folder, filePath) {
  let relative = path.relative(path.resolve(folder), path.resolve(filePath));
  return !!relative && relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative);
}

/**
 * @param {string} folder
 * @param {string[]} extensions
 * @returns {string[]}
 */
export function findFiles(folder, extensions) {
  return fs.readdirSync(folder, {
    withFileTypes: true,
  }).flatMap((item) => {
    let fullPath = `${folder}/${item.name}`.replaceAll('//', '/');
    if (item.isDirectory()) {
      return findFiles(fullPath, extensions);
    }
    let isMatched = item.isFile() && extensions.includes(item.name.split('.').pop().toLowerCase());
    return isMatched ? [fullPath] : [];
  });
}

/**
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function getContentHash(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

/**
 * Reads the file only when its size or modification time is new
 * @param {string} filePath
 * @returns {Promise<string>}
 */
export async function getFileHash(filePath) {
  let { mtimeMs, size } = await fs.promises.stat(filePath);
  let stamp = `${mtimeMs}:${size}`;
  let known = knownHashes.get(filePath);
  if (known?.stamp === stamp) {
    return known.sha256;
  }
  let sha256 = getContentHash(await fs.promises.readFile(filePath));
  knownHashes.set(filePath, {
    stamp,
    sha256,
  });
  return sha256;
}
