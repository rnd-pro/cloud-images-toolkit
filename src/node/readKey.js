import fs from 'fs';
import path from 'path';

/**
 * @param {Pick<CITConfig, 'apiKeyEnv' | 'apiKeyPath'>} cfg
 * @returns {string | null} text of the variable or of the file, null if both are missing
 */
export function readKey({ apiKeyEnv, apiKeyPath }) {
  let envKey = apiKeyEnv && process.env[apiKeyEnv]?.trim();
  if (envKey) {
    return envKey;
  }
  let keyPath = apiKeyPath && path.resolve(apiKeyPath);
  return keyPath && fs.existsSync(keyPath) ? fs.readFileSync(keyPath, 'utf8').trim() : null;
}

export default readKey;
