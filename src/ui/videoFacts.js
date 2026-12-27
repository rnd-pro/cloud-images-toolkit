import { findImages } from '../iso/findImages.js';
import { formatFileSize, getCommonFacts, getFolderFacts, getImageFacts } from './getFacts.js';

/** @typedef {import('./getFacts.js').Fact} Fact */

/** @type {Record<VideoVisibility, string>} */
export const VISIBILITY_NAMES = {
  private: 'Private',
  unlisted: 'Unlisted',
  public: 'Public',
};

/** @type {Record<CloudImageDescriptor['localFile'], string>} */
const LOCAL_FILE_TEXTS = {
  changed: 'Changed, not uploaded',
  old: 'Older than the uploaded one',
  none: 'Not on this computer',
};

/**
 * @param {number} [seconds]
 * @returns {string} for example `4:05` or `1:02:05`
 */
export function formatDuration(seconds) {
  if (!seconds) {
    return '';
  }
  let [hours, minutes, rest] = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    Math.floor(seconds % 60),
  ];
  let end = String(rest).padStart(2, '0');
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${end}` : `${minutes}:${end}`;
}

/**
 * @param {number} seconds
 * @param {number} [digits=0] - after the point
 * @returns {string} for example `0:00` or `0:18.04`
 */
export function formatMoment(seconds, digits = 0) {
  // 18.04 is a little less in the memory
  let units = Math.floor(seconds * 10 ** digits + .01);
  let text = formatDuration(Math.floor(units / 10 ** digits)) || '0:00';
  return digits ? `${text}.${String(units % 10 ** digits).padStart(digits, '0')}` : text;
}

/** @param {number} count - of changed files */
export let getUploadChangedText = (count) => count === 1 ? 'Upload as new video' : `Upload ${count} as new videos`;

/** @param {CloudImageDescriptor[]} videos */
let getTotalDuration = (videos) => formatDuration(videos.reduce((sum, { duration = 0 }) => sum + duration, 0));

/**
 * @param {string} name
 * @param {string} text
 * @returns {Fact}
 */
let getFact = (name, text) => ({
  name,
  text,
  value: '',
});

/**
 * @param {string} imgPath
 * @param {CloudImageDescriptor} video
 * @param {string} srcFolder
 * @returns {Fact[]}
 */
export function getVideoFacts(imgPath, video, srcFolder) {
  let { srcFormat, fileSize, duration, localFile } = video;
  let [path, uploaded, size, , id] = getImageFacts(imgPath, video, srcFolder);
  return [
    path,
    uploaded,
    // The service tells them after the processing
    ...(size.text ? [
      size,
    ] : []),
    ...(duration ? [
      getFact('Duration', formatDuration(duration)),
    ] : []),
    getFact('Type', [srcFormat, fileSize && formatFileSize(fileSize)].filter(Boolean).join(', ')),
    {
      ...id,
      name: 'Video ID',
    },
    ...(localFile ? [
      getFact('Local file', LOCAL_FILE_TEXTS[localFile]),
    ] : []),
  ];
}

/**
 * @param {CloudImageDescriptor[]} videos
 * @returns {Fact[]} what the videos have in common
 */
export function getCommonVideoFacts(videos) {
  return [
    ...getCommonFacts(videos),
    getFact('Total duration', getTotalDuration(videos)),
  ];
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} videos
 * @param {string} folder - with a slash at the end
 * @returns {Fact[]}
 */
export function getVideoFolderFacts(videos, folder) {
  return [
    ...getFolderFacts(videos, folder, 'Videos'),
    getFact('Total duration', getTotalDuration(findImages(videos, {
      folder,
    }).map((imgPath) => videos[imgPath]))),
  ];
}
