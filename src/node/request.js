/**
 * `fetch` that rejects on HTTP errors, so a failed CDN call is never taken for a successful one
 * @param {string} url
 * @param {RequestInit} init
 * @param {number[]} [allowedStatuses]
 * @returns {Promise<Response>}
 */
export async function request(url, init, allowedStatuses = []) {
  let response = await fetch(url, init);
  if (!response.ok && !allowedStatuses.includes(response.status)) {
    let details = (await response.text()).slice(0, 300);
    throw new Error(`HTTP ${response.status} ${details}`.trim());
  }
  return response;
}

export default request;
