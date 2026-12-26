/**
 * The dashboard can delete images and change files, and any website can send requests to a local server.
 * A foreign `Origin` means that the request comes from another website.
 * A foreign `Host` means that another website uses its own domain with a local address.
 * Clients other than browsers send no origin.
 * @param {import('http').IncomingMessage} req
 * @param {string} serverHost
 * @returns {boolean}
 */
export function isLocalRequest(req, serverHost) {
  let { host = '', origin } = req.headers;
  let hostName = host.replace(/:\d+$/, '');
  let localNames = ['localhost', '127.0.0.1', '[::1]', serverHost];
  return localNames.includes(hostName) && (!origin || origin === `http://${host}`);
}

export default isLocalRequest;
