// @ts-ignore - ws package namespace collision with DOM WebSocket type
import { WebSocketServer } from 'ws';
import fs from 'fs';
import http from 'http';
import { configs, host, ports } from './CFG.js';
import indexHtml from '../ui/index.html.js';
import esbuild from 'esbuild';
import FolderSync, { checkDir } from './FolderSync.js';
import ImsSync from './ImsSync.js';
import { getPath } from './getPath.js';

/** CFG safe for browser — strip sensitive fields, include collections metadata */
let browserConfigs = configs.map((cfg, i) => {
  let safe = { ...cfg };
  delete safe.apiKey;
  return safe;
});

let browserCFG = browserConfigs[0];

/**
 * Browsers let any website connect to a local WebSocket, so only the dashboard itself is accepted.
 * Clients other than browsers send no origin
 * @param {string} [origin]
 * @returns {boolean}
 */
function isAllowedOrigin(origin) {
  if (!origin) {
    return true;
  }
  let localHosts = ['localhost', '127.0.0.1', '[::1]', host];
  return localHosts.some((name) => {
    return origin === `http://${name}:${ports.http}`;
  });
}

/**
 * @param {string} name
 * @returns {(err: NodeJS.ErrnoException) => void}
 */
function onServerError(name) {
  return (err) => {
    let isBusy = err.code === 'EADDRINUSE';
    console.error(`🔴 ${name} server error: ${isBusy ? `port ${ports[name.toLowerCase()]} is already in use` : err.message}`);
    process.exit(1);
  };
}

const wss = new WebSocketServer({
  port: ports.ws,
  host,
  verifyClient: ({ origin }) => isAllowedOrigin(origin),
});

wss.on('error', onServerError('WS'));

wss.on('connection', (ws) => {

  /**
   * @param {WsCmdType} cmd
   * @param {any} [data]
   */
  let send = (cmd, data = null) => {
    ws.send(JSON.stringify({
      cmd,
      data,
    }));
  };

  /**
   * @param {string} successText
   * @param {SyncResult} result
   */
  let sendResult = (successText, { done, failed }) => {
    send('UPDATE');
    send('TEXT', failed ? `🔴 Processed: ${done}, failed: ${failed}. See the CIT server log for details.` : successText);
  };

  /** @type {Partial<Record<WsCmdType, (data: any) => Promise<void>>>} */
  const cmdMap = {
    FETCH: async (data) => {
      let selection = data?.selection || data;
      if (!Array.isArray(selection)) {
        return;
      }
      sendResult('Remote images are downloaded.', await FolderSync.fetch(selection, data.collectionIndex));
    },
    REMOVE: async (data) => {
      let selection = data?.selection || data;
      if (!Array.isArray(selection)) {
        return;
      }
      sendResult('Selection is removed.', await FolderSync.remove(selection, data.collectionIndex));
    },
    EDIT: async (data) => {
      FolderSync.edit(data?.update || data, data?.collectionIndex);
      send('TEXT', 'Data updated.');
    },
    SAVE_IMS: async (/** @type {WsMsgData} */ msgData) => {
      ImsSync.save(msgData.hash, msgData.srcData, msgData.collectionIndex);
      send('TEXT', `IMS descriptor saved to ${msgData.hash}.json`);
    },
    DELETE_IMS: async (data) => {
      ImsSync.delete(typeof data === 'string' ? data : data?.hash, data?.collectionIndex);
      send('TEXT', 'IMS descriptor deleted.');
    },
    PUB_DATA_IMG: async (/** @type {WsMsgData} */ msgData) => {
      await FolderSync.saveImage(msgData.localPath, msgData.imgData, msgData.collectionIndex);
      send('TEXT', 'File saved locally. Uploading to CDN...');
    },
    SAVE_CONFIG: async (/** @type {WsMsgData} */ msgData) => {
      let idx = msgData.collectionIndex ?? 0;
      let newCfg = msgData.config;
      if (!newCfg || !configs[idx]) {
        throw new Error('Invalid collection profile');
      }
      let rawCfg = JSON.parse(fs.readFileSync('cit-config.json', 'utf8'));
      if (Array.isArray(rawCfg)) {
        rawCfg[idx] = newCfg;
      } else {
        // Fallback for single object configs
        rawCfg = newCfg;
      }
      fs.writeFileSync('cit-config.json', JSON.stringify(rawCfg, null, 2));
      send('TEXT', 'Collection profile saved! Restarting CIT server...');
      setTimeout(() => {
        send('RELOAD');
        setTimeout(() => process.exit(2), 200);
      }, 500);
    },
  };

  ws.on('message', async (message) => {
    try {
      /** @type {WsMsg} */
      let wsm = JSON.parse(message);
      if (Object.hasOwn(cmdMap, wsm?.cmd)) {
        await cmdMap[wsm.cmd](wsm.data);
      }
    } catch (err) {
      console.error('🔴 WS message error:', err.message);
      send('UPDATE');
      send('TEXT', `🔴 ${err.message}`);
    }
  });

});

wss.on('listening', () => {
  console.log(`✅ WS server started on port ${ports.ws}`);
});

// Ensure sync data files exist for all collections
for (let cfg of configs) {
  if (!fs.existsSync(cfg.syncDataPath)) {
    checkDir(cfg.syncDataPath);
    fs.writeFileSync(cfg.syncDataPath, '{}');
  }
}

const httpServer = http.createServer((req, res) => {
  if (!req.url) {
    res.statusCode = 400;
    res.end('Bad request');
    return;
  }

  // Collections metadata
  if (req.method === 'GET' && req.url === '/collections.json') {
    let list = configs.map((cfg, i) => ({
      index: i,
      name: cfg.name,
      imgSrcFolder: cfg.imgSrcFolder,
    }));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(list));
    return;
  }

  // Sync data per collection: /sync-data/0.json, /sync-data/1.json, etc.
  let syncMatch = req.url.match(/^\/sync-data\/(\d+)\.json$/);
  if (req.method === 'GET' && syncMatch) {
    let idx = parseInt(syncMatch[1], 10);
    if (idx >= 0 && idx < configs.length) {
      res.setHeader('Content-Type', 'application/json');
      res.end(fs.readFileSync(configs[idx].syncDataPath, 'utf8'));
    } else {
      res.statusCode = 404;
      res.end('Collection not found');
    }
    return;
  }

  // IMS data per collection: /ims-data/0.json, /ims-data/1.json, etc.
  let imsMatch = req.url.match(/^\/ims-data\/(\d+)\.json$/);
  if (req.method === 'GET' && imsMatch) {
    let idx = parseInt(imsMatch[1], 10);
    if (idx >= 0 && idx < configs.length) {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(ImsSync.getList(idx)));
    } else {
      res.statusCode = 404;
      res.end('Collection not found');
    }
    return;
  }

  if (req.method === 'GET' && req.url.endsWith('CFG.js')) {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(`export const CFG = ${JSON.stringify(browserCFG)};export const configs = ${JSON.stringify(browserConfigs)};export const ports = ${JSON.stringify(ports)};export default CFG;`);
  } else if (req.method === 'GET' && req.url === '/') {
    try {
      let entryUrl = getPath('./src/ui/components/cit-app-shell/cit-ui.js');
      let js = esbuild.buildSync({
        entryPoints: [entryUrl],
        bundle: true,
        format: 'esm',
        minify: false,
        sourcemap: false,
        external: ['@symbiotejs/symbiote', 'immersive-media-spots/wgt/viewer', '*/node/CFG.js', 'crypto'],
        write: false,
      }).outputFiles[0].text;
      res.setHeader('Content-Type', 'text/html');
      // A replacer function keeps `$` sequences of the script as they are
      res.end(indexHtml.replace('{{SCRIPT}}', () => `<script type="module">${js}</script>`));
    } catch (err) {
      console.error('🔴 Build error:', err.message);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'text/html');
      res.end(`<!DOCTYPE html><html><body style="background:#111;color:#f66;font-family:monospace;padding:40px"><h1>⚠️ Build Error</h1><pre>${err.message}</pre></body></html>`);
    }
  } else if (req.method === 'GET' && req.url.endsWith('ims-data.json')) {
    // Legacy: return first collection's IMS data
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(ImsSync.getList(0)));
  } else if (req.method === 'GET' && req.url.endsWith('.json')) {
    // Legacy: return first collection's sync data
    res.setHeader('Content-Type', 'application/json');
    res.end(fs.readFileSync(configs[0].syncDataPath, 'utf8'));
  } else {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'text/plain');
    res.end('🔴 ERROR');
  }
});

httpServer.on('error', onServerError('HTTP'));

httpServer.listen(ports.http, host, () => {
  // Lets the launcher keep the same ports after a restart
  process.send?.(ports);
  console.log(`✅ HTTP server started on port ${ports.http}`);
  for (let cfg of configs) {
    console.log(`✅ [${cfg.name}] Watching: ${cfg.imgSrcFolder}`);
  }
  console.log(`✅ Cloud Images Toolkit dashboard is available at http://localhost:${ports.http}`);
});

FolderSync.startAll(({ failed }) => {
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(JSON.stringify({
        cmd: 'UPDATE',
        data: null,
      }));
      client.send(JSON.stringify({
        cmd: 'TEXT',
        data: failed ? `🔴 Uploading finished, failed images: ${failed}. See the CIT server log for details.` : 'Uploading finished successfully!',
      }));
    }
  });
});
ImsSync.startAll(() => {
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(JSON.stringify({
        cmd: 'UPDATE_IMS',
        data: null,
      }));
    }
  });
});

function shutdown() {
  console.log('\n🟡 Shutting down CIT...');
  wss.close();
  httpServer.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
