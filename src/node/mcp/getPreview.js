import { imageSize } from 'image-size';
import { getItemPreviewUrl } from '../../iso/getImgUrl.js';
import { request } from '../request.js';

/** Formats that AI models can see, by the names of `image-size` */
const MIME_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

/** Models refuse larger images */
const MAX_SIZE = 3 * 1024 * 1024;
const MAX_SVG_SIZE = 20 * 1024;

/**
 * @param {CITConfig} cfg
 * @param {CloudImageDescriptor} image
 * @param {number} width
 * @returns {Promise<McpContent>} the picture, or the source text of an SVG file
 */
export async function getPreview(cfg, image, width) {
  let response = await request(getItemPreviewUrl(cfg, image, width), {
    headers: {
      Accept: Object.values(MIME_TYPES).join(','),
    },
  });
  let bytes = Buffer.from(await response.arrayBuffer());
  let type = '';
  try {
    ({ type } = imageSize(new Uint8Array(bytes)));
  } catch {
    throw new Error('The CDN did not return an image. Check "previewUrlTemplate" and "imgUrlTemplate" in cit-config.json.');
  }
  if (type !== 'svg' && !Object.hasOwn(MIME_TYPES, type)) {
    throw new Error(`There is no preview for the format "${type}"`);
  }
  if (bytes.length > (type === 'svg' ? MAX_SVG_SIZE : MAX_SIZE)) {
    throw new Error(`The preview is too large: ${Math.ceil(bytes.length / 1024)} KB. Try a smaller width.`);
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

export default getPreview;
