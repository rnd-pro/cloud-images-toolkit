const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})`;
const TIMES_PATTERN = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`);

/** @type {Record<string, string>} */
const ENTITIES = {
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' ',
  '&amp;': '&',
};

/**
 * @typedef {Object} SubtitleCue
 * @property {number} start - seconds
 * @property {number} end
 * @property {string} text - without styles, can have several lines
 */

/** @param {string[]} parts - hours, minutes, seconds and the part after the point */
function getSeconds([hours = '0', minutes, seconds, rest]) {
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(`${seconds}.${rest}`);
}

/** @param {string} text */
function cleanText(text) {
  // Styles and positions: `<i>`, `<v Name>`, `{\an8}`
  return text.replaceAll(/<\/?[a-z\d][^>]*>|\{\\[^}]*\}/gi, '').replaceAll(/&(lt|gt|nbsp|amp);/g, (entity) => ENTITIES[entity]).trim();
}

/**
 * @param {string} content - of a WebVTT or SubRip file
 * @returns {SubtitleCue[]} sorted by time, empty if the file has no texts with times
 */
export function parseSubtitles(content) {
  return content.replace(/^\uFEFF/, '').replaceAll(/\r\n?/g, '\n').split(/\n[ \t]*\n/).flatMap((block) => {
    let lines = block.split('\n');
    let timesIndex = lines.findIndex((line) => TIMES_PATTERN.test(line));
    if (timesIndex < 0) {
      return [];
    }
    let [, ...parts] = lines[timesIndex].match(TIMES_PATTERN);
    let start = getSeconds(parts.slice(0, 4));
    let end = getSeconds(parts.slice(4));
    let text = cleanText(lines.slice(timesIndex + 1).join('\n'));
    return text && end > start ? [
      {
        start,
        end,
        text,
      },
    ] : [];
  }).sort((a, b) => a.start - b.start);
}

export default parseSubtitles;
