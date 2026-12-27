import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';

/** Bytes that are read at once, videos do not fit in the memory */
const READ_SIZE = 1024 * 1024;

/** @type {Map<string, { stamp: string, sha256: string }>} */
let knownHashes = new Map();

/** @param {string} fullPath */
export function checkDir(fullPath) {
  fs.mkdirSync(path.dirname(fullPath), {
    recursive: true,
  });
}

/** @param {string} filePath */
function getTargetPaths(filePath) {
  checkDir(filePath);
  let targetPath = fs.existsSync(filePath) ? fs.realpathSync(filePath) : filePath;
  return {
    targetPath,
    tmpPath: `${targetPath}.${process.pid}.tmp`,
  };
}

/** @param {string} tmpPath */
function removeTmpFile(tmpPath) {
  fs.rmSync(tmpPath, {
    force: true,
  });
}

/**
 * The file appears with the complete content or does not change at all, also when the process is stopped
 * @param {string} filePath
 * @param {string | Uint8Array} content
 * @param {{ mode?: number }} [options]
 */
export function writeFileSafely(filePath, content, options) {
  let { targetPath, tmpPath } = getTargetPaths(filePath);
  try {
    fs.writeFileSync(tmpPath, content, {
      ...options,
      flush: true,
    });
    fs.renameSync(tmpPath, targetPath);
  } catch (error) {
    removeTmpFile(tmpPath);
    throw error;
  }
}

/**
 * The same for a file that is too large for the memory
 * @param {string} filePath
 * @param {import('stream').Readable} stream
 */
export async function writeStreamSafely(filePath, stream) {
  let { targetPath, tmpPath } = getTargetPaths(filePath);
  try {
    await pipeline(stream, fs.createWriteStream(tmpPath, {
      flush: true,
    }));
    fs.renameSync(tmpPath, targetPath);
  } catch (error) {
    removeTmpFile(tmpPath);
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
  let hash = crypto.createHash('sha256');
  await pipeline(fs.createReadStream(filePath, {
    highWaterMark: READ_SIZE,
  }), hash);
  let sha256 = hash.digest('hex');
  knownHashes.set(filePath, {
    stamp,
    sha256,
  });
  return sha256;
}
