/** Later types win if a language has several files */
export const SUBTITLE_TYPES = [
  'srt',
  'vtt',
];

/** Other parts of a name can look like a language too, for example in `tour.txt.vtt` */
const KNOWN_LANGUAGES = new Intl.DisplayNames('en', {
  type: 'language',
  fallback: 'none',
});

/**
 * @param {string} name
 * @returns {boolean} true for a language as in `en`, `pt-BR` or `zh-Hant`
 */
function isLanguage(name) {
  try {
    return Boolean(KNOWN_LANGUAGES.of(name));
  } catch {
    return false;
  }
}

/**
 * @param {string} filePath
 * @returns {boolean}
 */
export let isSubtitlePath = (filePath) => SUBTITLE_TYPES.includes(filePath.split('.').pop().toLowerCase());

/**
 * @param {string} filePath
 * @returns {string} path without the extension
 */
export let getBasePath = (filePath) => filePath.slice(0, filePath.lastIndexOf('.'));

/**
 * @param {string} imgPath - the video
 * @param {string} language
 * @param {string} type
 * @returns {string} for example `./cit-videos/pump-tour.en.vtt`
 */
export let getSubtitlePath = (imgPath, language, type) => `${getBasePath(imgPath)}.${language}.${type}`;

/**
 * @param {string} filePath
 * @returns {{ basePath: string, language: string, type: string } | null} null if the name has no language
 */
export function parseSubtitlePath(filePath) {
  let name = getBasePath(filePath);
  let language = name.split('/').pop().split('.').slice(1).pop() || '';
  return isSubtitlePath(filePath) && isLanguage(language) ? {
    basePath: name.slice(0, -language.length - 1),
    language,
    type: filePath.split('.').pop().toLowerCase(),
  } : null;
}
