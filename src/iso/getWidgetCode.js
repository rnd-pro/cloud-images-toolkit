import { fillTpl } from './fillTpl.js';

/**
 * @param {any} data
 * @returns {string} URL that contains the data
 */
export function getDataUrl(data) {
  // `btoa` accepts only single-byte characters, captions can be in any language
  let binaryString = Array.from(new TextEncoder().encode(JSON.stringify(data)), (byte) => String.fromCharCode(byte)).join('');
  return `data:application/json;base64,${btoa(binaryString)}`;
}

/**
 * @param {string} tag
 * @param {string} hash
 * @param {string} dataUrl - is used when the public URL is not set
 * @param {string} [imsUrlTemplate]
 * @returns {string}
 */
export function getWidgetCode(tag, hash, dataUrl, imsUrlTemplate) {
  let url = imsUrlTemplate ? fillTpl(imsUrlTemplate, {
    HASH: hash,
  }) : dataUrl;
  return /*html*/ `<${tag} src-data="${url}"></${tag}>`;
}

export default getWidgetCode;
