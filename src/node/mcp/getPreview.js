import { getEditedParts, PART_NAMES } from '../../ui/copiedEdits.js';
import { getFullEdits } from '../../ui/imageEdits.js';
import { fetchPreview, MIME_TYPES } from '../fetchPreview.js';
import { getErrorMessage } from '../request.js';

export const PREVIEW_WIDTH = 640;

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

/**
 * @param {CITConfig} cfg
 * @param {CloudImageDescriptor} image
 * @param {number} width
 * @param {object} info - gets the reason if there is no preview
 * @returns {Promise<McpContent[]>}
 */
export async function getPreviewContent(cfg, image, width, info) {
  /** @type {McpContent[]} */
  let preview = [];
  let error;
  try {
    preview.push(await getPreview(cfg, image, width));
  } catch (previewError) {
    error = `No preview: ${getErrorMessage(previewError)}`;
  }
  return [
    {
      type: 'text',
      text: JSON.stringify({
        ...info,
        error,
      }),
    },
    ...preview,
  ];
}

/**
 * @param {ImageEdits} [edits]
 * @returns {string[] | undefined} what was changed in the image editor, by the names of the dashboard
 */
export function getEditNames(edits) {
  return edits && getEditedParts(getFullEdits(edits)).map((part) => PART_NAMES[part]);
}

export default getPreview;
