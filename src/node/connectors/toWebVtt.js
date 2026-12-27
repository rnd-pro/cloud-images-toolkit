/**
 * Browsers and video services play subtitles only in the format WebVTT
 * @param {string} text - of a WebVTT or SRT file
 * @returns {string}
 */
export function toWebVtt(text) {
  let content = text.replace(/^\uFEFF/, '').replaceAll(/\r\n?/g, '\n');
  return content.startsWith('WEBVTT') ? content : `WEBVTT\n\n${content.trimStart().replaceAll(/(\d{2}:\d{2}),(\d{3})/g, '$1.$2')}`;
}

export default toWebVtt;
