/** Everything except for the statuses that `request` repeats after a pause */
export const ANSWERED_STATUSES = [400, 401, 403, 404, 409, 413, 415, 422];

/** Answers to a part of an upload that can be sent again */
export const PART_STATUSES = [401, 404, 409, 410, 423, 500, 502, 503, 504];

const REFUSED_STATUSES = [400, 413, 415, 422];

/**
 * The work can not go on without the user
 * @param {string} message
 */
export let createKeyError = (message) => Object.assign(new Error(message), {
  isFinal: true,
  isKeyError: true,
});

/**
 * Marks the errors that are the same for the same file
 * @param {Promise<any>} result
 */
export async function withRefusals(result) {
  try {
    await result;
  } catch (error) {
    throw Object.assign(error, {
      isRefused: REFUSED_STATUSES.includes(error.status),
    });
  }
}

/** @param {string} host - with or without the protocol */
export let getHostUrl = (host) => `${/^https?:\/\//.test(host) ? '' : 'https://'}${host.replace(/\/+$/, '')}`;

/** @param {string} url */
export let isHostUrl = (url) => URL.canParse(url) && new URL(url).pathname === '/';
