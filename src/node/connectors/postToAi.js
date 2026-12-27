import { request } from '../request.js';
import { ANSWERED_STATUSES } from './videoRequests.js';

/**
 * @param {Response} response
 * @param {string} owner
 * @param {number[]} keyStatuses
 * @returns {Promise<Error & { code?: string }>}
 */
async function getError(response, owner, keyStatuses) {
  let text = await response.text();
  let message = '';
  let code;
  try {
    ({ message, code } = JSON.parse(text).error);
  } catch {
    // Not from the API itself
  }
  let reason = message || `HTTP ${response.status} ${text.slice(0, 300)}`.trim();
  let explanation = keyStatuses.includes(response.status) ? `${owner} does not take this API key. `
    : response.status === 429 ? `The limit of your ${owner} account is reached. `
    : '';
  return Object.assign(new Error(`${explanation}${reason}`), {
    code,
  });
}

/**
 * @param {string} url
 * @param {Object} options
 * @param {string} options.owner - name of the company for the error texts
 * @param {number[]} options.keyStatuses - answers to a wrong key
 * @param {Record<string, string>} options.headers
 * @param {object} options.body
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<any>} the answer of the AI service
 */
export async function postToAi(url, { owner, keyStatuses, headers, body, signal }) {
  let response = await request(url, {
    method: 'POST',
    signal,
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  }, [
    ...ANSWERED_STATUSES,
    402,
    429,
  ]);
  if (!response.ok) {
    throw await getError(response, owner, keyStatuses);
  }
  return response.json();
}

export default postToAi;
