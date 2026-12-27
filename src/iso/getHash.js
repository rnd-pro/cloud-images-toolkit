/**
 * The names of widget files depend on it, so it can not be changed
 * @param {string} text
 * @returns {Promise<string>} SHA-1
 */
export async function getHash(text) {
  let hash = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export default getHash;
