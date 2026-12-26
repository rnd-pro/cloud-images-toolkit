#!/usr/bin/env node

import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { spawn } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const scriptPath = resolve(__dirname, '../src/node/serve.js');

let child;

/** @type {{ ws?: number, http?: number }} */
let ports = {};

function startServer() {
  child = spawn(process.execPath, [scriptPath], {
    stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
    env: {
      ...process.env,
      // The opened dashboard reloads after a restart and expects the same address
      ...(ports.http && {
        CIT_WS_PORT: String(ports.ws),
        CIT_HTTP_PORT: String(ports.http),
      }),
    },
  });

  child.on('message', (message) => {
    ports = message;
  });

  child.on('error', (err) => {
    console.error('Failed to start CIT:', err);
    process.exit(1);
  });

  child.on('exit', (code) => {
    if (code === 2) {
      console.log('🔄 Restarting CIT server...');
      startServer();
    } else if (code !== 0 && code !== null) {
      process.exit(code);
    } else {
      process.exit(0);
    }
  });
}

startServer();

['SIGINT', 'SIGTERM'].forEach((signal) => {
  process.on(signal, () => {
    child?.kill(signal);
    process.exit(0);
  });
});
