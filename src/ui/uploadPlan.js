import { getBasePath, getSubtitlePath, parseSubtitlePath } from '../iso/subtitleFiles.js';

/**
 * @typedef {Object} UploadFile
 * @property {string} imgPath - where the file is saved
 * @property {File} file
 */

/**
 * On macOS and Windows names that differ only by the case belong to the same file
 * @param {string} imgPath
 */
let getKey = (imgPath) => imgPath.normalize().toLowerCase();

/**
 * @param {import('./readDroppedFiles.js').SourceFile[]} files
 * @param {string} folder - with a slash at the end
 * @param {string[]} takenPaths - images that already exist
 * @returns {{ newFiles: UploadFile[], conflicts: UploadFile[] }} a conflict has the path of the existing image
 */
export function getUploadPlan(files, folder, takenPaths) {
  let taken = new Map(takenPaths.map((imgPath) => [getKey(imgPath), imgPath]));
  /** @type {UploadFile[]} */
  let newFiles = [];
  /** @type {UploadFile[]} */
  let conflicts = [];
  files.forEach(({ path, file }) => {
    let imgPath = folder + path;
    let takenPath = taken.get(getKey(imgPath));
    (takenPath ? conflicts : newFiles).push({
      imgPath: takenPath || imgPath,
      file,
    });
  });
  return {
    newFiles,
    conflicts,
  };
}

/**
 * Subtitles are saved next to the video with the same name
 * @param {import('./readDroppedFiles.js').SourceFile[]} files
 * @param {string} folder - with a slash at the end
 * @param {string[]} videoPaths - of the collection and of the new files
 * @returns {{ newFiles: UploadFile[], unknownNames: string[] }} files without a video or a language are unknown
 */
export function getSubtitlePlan(files, folder, videoPaths) {
  let videos = new Map(videoPaths.map((imgPath) => [getKey(getBasePath(imgPath)), imgPath]));
  /** @type {UploadFile[]} */
  let newFiles = [];
  /** @type {string[]} */
  let unknownNames = [];
  files.forEach(({ path, file }) => {
    let name = parseSubtitlePath(path);
    let videoPath = name && videos.get(getKey(folder + name.basePath));
    if (videoPath) {
      newFiles.push({
        imgPath: getSubtitlePath(videoPath, name.language, name.type),
        file,
      });
    } else {
      unknownNames.push(file.name);
    }
  });
  return {
    newFiles,
    unknownNames,
  };
}

/**
 * @param {UploadFile[]} files
 * @param {string[]} takenPaths
 * @returns {UploadFile[]} the same files with free names, such as `photo-2.png`
 */
export function withFreeNames(files, takenPaths) {
  let taken = new Set(takenPaths.map(getKey));
  return files.map(({ imgPath, file }) => {
    let nameEnd = imgPath.lastIndexOf('.');
    let freePath = imgPath;
    for (let number = 2; taken.has(getKey(freePath)); number++) {
      freePath = `${imgPath.slice(0, nameEnd)}-${number}${imgPath.slice(nameEnd)}`;
    }
    taken.add(getKey(freePath));
    return {
      imgPath: freePath,
      file,
    };
  });
}
