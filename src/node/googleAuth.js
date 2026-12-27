import crypto from 'crypto';
import { once } from 'events';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { writeFileSafely } from './files.js';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

/** The user needs some time for the pages of Google */
const SIGN_IN_LIMIT = 10 * 60 * 1000;

/** A token is not used in its last minute */
const TOKEN_RESERVE = 60 * 1000;

/** Answers of Google that a new attempt does not change */
const REFUSED_STATUSES = [400, 401, 403];

/**
 * The file of a "Desktop app" client from Google Cloud with the sign-in that CIT adds
 * @typedef {Object} GoogleKey
 * @property {string} client_id
 * @property {string} [client_secret]
 * @property {string} [auth_uri]
 * @property {string} [token_uri]
 * @property {string} [refresh_token]
 */

/**
 * Access tokens by their refresh tokens
 * @type {Map<string, { token: string, expires: number }>}
 */
let accessTokens = new Map();

/** The work can not go on without the user */
export class SignInError extends Error {
  isFinal = true;
}

/**
 * @param {CITConfig} cfg
 * @returns {{ content: any, key: GoogleKey }}
 */
function readKey({ apiKeyPath, apiKeyEnv }) {
  let envText = apiKeyEnv && process.env[apiKeyEnv]?.trim();
  if (!envText && !fs.existsSync(apiKeyPath)) {
    throw new SignInError(`Create a "Desktop app" client in Google Cloud and save its JSON file as ${apiKeyPath}`);
  }
  let source = envText ? `The variable ${apiKeyEnv}` : `The file ${apiKeyPath}`;
  let content;
  try {
    content = JSON.parse(envText || fs.readFileSync(apiKeyPath, 'utf8'));
  } catch {
    throw new SignInError(`${source} is not a JSON file from Google Cloud`);
  }
  if (!content?.installed?.client_id) {
    throw new SignInError(`${source} has no "Desktop app" client of Google Cloud`);
  }
  return {
    content,
    key: {
      ...content.installed,
      refresh_token: content.refresh_token,
    },
  };
}

/**
 * @param {CITConfig} cfg
 * @param {string} refreshToken
 */
function saveRefreshToken(cfg, refreshToken) {
  let { content } = readKey(cfg);
  writeFileSafely(cfg.apiKeyPath, `${JSON.stringify({
    ...content,
    refresh_token: refreshToken,
  }, null, 2)}\n`, {
    // Only for this user of the computer
    mode: 0o600,
  });
}

/**
 * @param {GoogleKey} key
 * @param {Record<string, string>} params
 * @param {CdnRequest} request
 * @returns {Promise<{ access_token: string, expires_in: number, refresh_token?: string, scope?: string }>}
 */
async function requestToken({ client_id, client_secret, token_uri }, params, request) {
  let response = await request(token_uri || TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      client_id,
      ...(client_secret && {
        client_secret,
      }),
      ...params,
    }),
  }, REFUSED_STATUSES);
  let answer = await response.json();
  if (answer.error === 'invalid_grant') {
    throw new SignInError('The sign-in with Google is over, sign in again');
  }
  if (!response.ok) {
    throw new SignInError(`Google refuses the sign-in: ${answer.error_description || answer.error}`);
  }
  return answer;
}

/**
 * @param {string} refreshToken
 * @param {{ access_token: string, expires_in: number }} answer
 */
function keepAccessToken(refreshToken, { access_token, expires_in }) {
  accessTokens.set(refreshToken, {
    token: access_token,
    expires: Date.now() + expires_in * 1000 - TOKEN_RESERVE,
  });
  return access_token;
}

/**
 * @param {CITConfig} cfg
 * @param {CdnRequest} request
 * @param {boolean} [isNew] - the service does not take the known token any more
 * @returns {Promise<string>}
 */
export async function getAccessToken(cfg, request, isNew = false) {
  let { key } = readKey(cfg);
  if (!key.refresh_token) {
    throw new SignInError('Connect your YouTube channel in the Video tab of the dashboard');
  }
  let known = accessTokens.get(key.refresh_token);
  if (known?.expires > Date.now() && !isNew) {
    return known.token;
  }
  return keepAccessToken(key.refresh_token, await requestToken(key, {
    grant_type: 'refresh_token',
    refresh_token: key.refresh_token,
  }, request));
}

/**
 * @param {CITConfig} cfg
 * @returns {boolean} false if the user has never signed in. Throws an error if there is no client
 */
export let hasSignIn = (cfg) => Boolean(readKey(cfg).key.refresh_token);

/** @param {string} text */
let getPage = (text) => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>CIT</title></head><body style="display: grid; place-items: center; height: 90vh; background: #212121; color: #eee; font: 16px sans-serif">${text}</body></html>`;

/**
 * Google sends the user back to a local address with the code
 * @param {http.Server} server
 * @param {string} state
 * @returns {Promise<string>}
 */
function waitForCode(server, state) {
  return new Promise((resolve, reject) => {
    let timeout = setTimeout(() => reject(new SignInError('The sign-in with Google was not finished')), SIGN_IN_LIMIT);
    timeout.unref();
    server.on('request', (req, res) => {
      let params = new URL(req.url, 'http://127.0.0.1').searchParams;
      // Other pages can open this address too
      let isAnswer = params.get('state') === state;
      let code = params.get('code');
      res.writeHead(isAnswer ? 200 : 404, {
        'Content-Type': 'text/html',
        'Connection': 'close',
      });
      res.end(getPage(!isAnswer ? 'Not found' : code ? 'You can close this page and go back to CIT.' : 'The access was not allowed. You can close this page.'));
      if (isAnswer) {
        clearTimeout(timeout);
        if (code) {
          resolve(code);
        } else {
          reject(new SignInError('The access to YouTube was not allowed'));
        }
      }
    });
  });
}

/**
 * @param {CITConfig} cfg
 * @param {string} scope
 * @param {CdnRequest} request
 * @returns {Promise<{ url: string, result: Promise<void> }>} address for the user, the result is ready after the sign-in
 */
export async function startSignIn(cfg, scope, request) {
  let { key } = readKey(cfg);
  if (cfg.apiKeyEnv && process.env[cfg.apiKeyEnv]) {
    throw new SignInError(`The sign-in can not be saved to the variable ${cfg.apiKeyEnv}. Sign in with the file ${path.basename(cfg.apiKeyPath)}, then copy its text to the variable`);
  }
  let state = crypto.randomBytes(16).toString('base64url');
  let verifier = crypto.randomBytes(32).toString('base64url');
  let server = http.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let redirectUri = `http://127.0.0.1:${/** @type {import('net').AddressInfo} */ (server.address()).port}`;

  let finish = async () => {
    try {
      let code = await waitForCode(server, state);
      let answer = await requestToken(key, {
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
      }, request);
      // The user can switch off a permission on the page of Google
      if (!answer.refresh_token || !answer.scope?.split(' ').includes(scope)) {
        throw new SignInError('The access to YouTube was not allowed');
      }
      saveRefreshToken(cfg, answer.refresh_token);
      keepAccessToken(answer.refresh_token, answer);
    } finally {
      server.close();
    }
  };

  let url = new URL(key.auth_uri || AUTH_URL);
  Object.entries({
    client_id: key.client_id,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope,
    state,
    code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    access_type: 'offline',
    // Without it Google gives no refresh token for the second sign-in
    prompt: 'consent',
  }).forEach(([name, value]) => url.searchParams.set(name, value));
  return {
    url: url.href,
    result: finish(),
  };
}
