import { request } from '../request.js';
import { ANSWERED_STATUSES } from './videoRequests.js';

/**
 * @param {number} status
 * @param {string} text - of the answer
 * @param {any} answer - null if the text is not from the API itself
 * @param {string} owner
 * @param {number[]} keyStatuses
 * @returns {Error & { code?: string }}
 */
function getError(status, text, answer, owner, keyStatuses) {
  let { message, code } = answer?.error || {};
  let reason = message || `HTTP ${status} ${text.slice(0, 300)}`.trim();
  let explanation = keyStatuses.includes(status) ? `${owner} does not take this API key. `
    : status === 429 ? `The limit of your ${owner} account is reached. `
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
 * @param {object | FormData} options.body
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<any>} the answer of the AI service
 */
export async function postToAi(url, { owner, keyStatuses, headers, body, signal }) {
  let response = await request(url, {
    method: 'POST',
    signal,
    ...(body instanceof FormData ? {
      headers,
      body,
    } : {
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }),
  }, [
    ...ANSWERED_STATUSES,
    402,
    429,
  ]);
  let text = await response.text();
  let answer = null;
  try {
    answer = JSON.parse(text);
  } catch {
    // A page of a proxy, or a wrong address
  }
  // Some services answer with an error and the status 200
  if (!response.ok || !answer || answer.error) {
    throw getError(response.status, text, answer, owner, keyStatuses);
  }
  return answer;
}

export default postToAi;
