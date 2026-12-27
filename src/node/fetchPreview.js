import { imageSize } from 'image-size';
import { getItemPreviewUrl } from '../iso/getImgUrl.js';
import { request } from './request.js';

/** Formats that AI models can see, by the names of `image-size` */
export const MIME_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

/**
 * @param {CITConfig} cfg
 * @param {CloudImageDescriptor} image
 * @param {number} width
 * @returns {Promise<{ bytes: Buffer<ArrayBuffer>, type: string }>} a picture for an AI model, or an SVG file
 */
export async function fetchPreview(cfg, image, width) {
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
  return {
    bytes,
    type,
  };
}

export default fetchPreview;
