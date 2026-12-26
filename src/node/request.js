const MAX_REPEATS = 3;
const DEFAULT_PAUSE = 5000;
const MAX_PAUSE = 5 * 60 * 1000;

/** The CDN is busy or has a limit of requests: 420 is used by Cloudinary */
const BUSY_STATUSES = [420, 429, 503];

/** @type {Map<string, number>} */
let pausedUntil = new Map();

/**
 * @param {number} ms
 * @returns {Promise<void>}
 */
export function waitFor(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * @param {Error} error
 * @returns {string} the reason of a failed request, `fetch` itself says only "fetch failed"
 */
export function getErrorMessage(error) {
  let cause = /** @type {NodeJS.ErrnoException | undefined} */ (error.cause);
  return cause?.message || cause?.code || error.message || String(error);
}

/**
 * @param {Response} response
 * @returns {number} milliseconds
 */
function getPause(response) {
  let retryAfter = response.headers.get('retry-after');
  if (!retryAfter) {
    return DEFAULT_PAUSE;
  }
  let seconds = Number(retryAfter);
  let pause = Number.isNaN(seconds) ? Date.parse(retryAfter) - Date.now() : seconds * 1000;
  return Number.isNaN(pause) ? DEFAULT_PAUSE : Math.max(pause, 0);
}

/**
 * `fetch` that rejects on HTTP errors, so a failed CDN call is never taken for a successful one.
 * When the CDN asks for a pause, all requests to it wait
 * @param {string} url
 * @param {RequestInit} init
 * @param {number[]} [allowedStatuses]
 * @param {(pausedUntil: number) => void} [onPause]
 * @returns {Promise<Response>}
 */
export async function request(url, init, allowedStatuses = [], onPause) {
  let { host } = new URL(url);
  for (let repeats = 0; ; repeats++) {
    while (pausedUntil.get(host) > Date.now()) {
      onPause?.(pausedUntil.get(host));
      await waitFor(pausedUntil.get(host) - Date.now());
    }
    let response = await fetch(url, init);
    if (response.ok || allowedStatuses.includes(response.status)) {
      return response;
    }
    let pause = BUSY_STATUSES.includes(response.status) ? getPause(response) : Infinity;
    if (repeats === MAX_REPEATS || pause > MAX_PAUSE) {
      let details = (await response.text()).slice(0, 300);
      throw new Error(`HTTP ${response.status} ${details}`.trim());
    }
    await response.body?.cancel();
    console.log(`🟡 ${host} asks to slow down (HTTP ${response.status}), the next request is in ${Math.ceil(pause / 1000)} s`);
    pausedUntil.set(host, Date.now() + pause);
  }
}

export default request;
