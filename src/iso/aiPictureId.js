const PATTERN = /^ai:(\d{8}-\d{6}-[\da-f]{6})\/(\d+)$/;

/**
 * @param {string} requestId
 * @param {number} number
 */
export let getAiPictureId = (requestId, number) => `ai:${requestId}/${number}`;

/**
 * @param {string} id
 * @returns {{ requestId: string, number: number } | null} null for something else, such as a path of an image
 */
export function parseAiPictureId(id) {
  let [, requestId, number] = String(id).match(PATTERN) || [];
  return requestId ? {
    requestId,
    number: Number(number),
  } : null;
}

export default getAiPictureId;
