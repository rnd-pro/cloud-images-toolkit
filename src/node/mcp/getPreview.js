import { fetchPreview, MIME_TYPES } from '../fetchPreview.js';

/** Models refuse larger images */
const MAX_SIZE = 3 * 1024 * 1024;
const MAX_SVG_SIZE = 20 * 1024;

/**
 * @param {{ bytes: Buffer, type: string }} file
 * @param {string} advice - if it is too large
 * @returns {McpContent} the picture, or the source text of an SVG file
 */
export function getPictureContent({ bytes, type }, advice) {
  if (bytes.length > (type === 'svg' ? MAX_SVG_SIZE : MAX_SIZE)) {
    throw new Error(`The preview is too large: ${Math.ceil(bytes.length / 1024)} KB. ${advice}`);
  }
  return type === 'svg' ? {
    type: 'text',
    text: bytes.toString(),
  } : {
    type: 'image',
    data: bytes.toString('base64'),
    mimeType: MIME_TYPES[type],
  };
}

/**
 * @param {CITConfig} cfg
 * @param {CloudImageDescriptor} image
 * @param {number} width
 * @returns {Promise<McpContent>}
 */
export async function getPreview(cfg, image, width) {
  return getPictureContent(await fetchPreview(cfg, image, width), 'Try a smaller width.');
}

export default getPreview;
