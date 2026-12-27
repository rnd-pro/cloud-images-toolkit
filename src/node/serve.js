// @ts-ignore - ws package namespace collision with DOM WebSocket type
import { WebSocketServer } from 'ws';
import fs from 'fs';
import http from 'http';
import { Activity } from './Activity.js';
import { AiImages, getAiData } from './ai/AiImages.js';
import { collectionIds, configHash, configs, getCollection, host, port, profiles, videoConfigs } from './CFG.js';
import indexHtml from '../ui/index.html.js';
import { writeFileSafely } from './files.js';
import FolderSync from './FolderSync.js';
import ImsSync from './ImsSync.js';
import { getBrowserFile, updateBrowserFiles } from './browserFiles.js';
import { createCommands } from './createCommands.js';
import { isLocalRequest } from './isLocalRequest.js';
import { handleAiImage, handleLocalImage } from './localImages.js';
import { saveDashboardAddress } from './openDashboard.js';
import { StorySync } from './StorySync.js';
import { getVideos } from './videoActions.js';
import { getVideoId, isVideoId } from '../iso/collectionId.js';

/** Only these values go to the browser: a connector can keep secrets in the config */
const BROWSER_FIELDS = [
  'name',
  'imgSrcFolder',
  'imgTypes',
  'variants',
  'imgUrlTemplate',
  'previewUrlTemplate',
  'originalUrlTemplate',
  'imsUrlTemplate',
  'pageUrlTemplate',
  'playerUrlTemplate',
  'widgetFields',
  'subtitlesUrlTemplate',
  'videoService',
  'aiService',
  'otherServices',
];

/** @param {CITConfig} cfg */
let getBrowserConfig = (cfg) => Object.fromEntries(BROWSER_FIELDS.map((field) => [field, cfg[field]]));

let browserConfigs = configs.map(getBrowserConfig);

let browserVideoConfigs = Object.fromEntries(Object.entries(videoConfigs).map(([id, cfg]) => [id, getBrowserConfig(cfg)]));

/** Values that the user edits in the dashboard */
let browserProfiles = profiles.map(({ apiKey, ...profile }) => profile);

let browserConfigModule = [
  `export const configs = ${JSON.stringify(browserConfigs)};`,
  `export const videoConfigs = ${JSON.stringify(browserVideoConfigs)};`,
  `export const collectionIds = ${JSON.stringify(collectionIds)};`,
  `export const profiles = ${JSON.stringify(browserProfiles)};`,
  'export const CFG = configs[0];',
  'export default CFG;',
].join('\n');

// Ensure sync data files exist for all collections
for (let id of collectionIds) {
  let { syncDataPath } = getCollection(id).cfg;
  if (!fs.existsSync(syncDataPath)) {
    writeFileSafely(syncDataPath, '{}');
  }
}

/**
 * @param {http.ServerResponse} res
 * @param {string} contentType
 * @param {string | Uint8Array} content
 * @param {number} [statusCode]
 */
function reply(res, contentType, content, statusCode = 200) {
  res.writeHead(statusCode, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache',
  });
  res.end(content);
}

/** @param {http.ServerResponse} res */
async function replyWithPage(res) {
  try {
    await updateBrowserFiles();
    reply(res, 'text/html', indexHtml);
  } catch (err) {
    console.error('🔴 Build error:', err.message);
    let message = err.message.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
    reply(res, 'text/html', `<!DOCTYPE html><html><body style="background:#111;color:#f66;font-family:monospace;padding:40px"><h1>⚠️ Build Error</h1><pre>${message}</pre></body></html>`, 500);
  }
}

/** @type {Record<string, (collectionIndex: number) => any>} */
const COLLECTION_DATA = {
  'sync-data': (collectionIndex) => FolderSync.getImages(collectionIndex),
  'ims-data': (collectionIndex) => ImsSync.getList(collectionIndex),
  'ims-files': (collectionIndex) => ImsSync.getFiles(collectionIndex),
  'stories': (collectionIndex) => StorySync.getFolders(collectionIndex),
  'video-data': (collectionIndex) => getVideos(getVideoId(collectionIndex)),
  'ai-data': (collectionIndex) => getAiData(configs[collectionIndex]),
};

/**
 * The dashboards show more about a video than its saved data
 * @param {CollectionId} collectionIndex
 * @param {ActivityUpdate['images']} images
 */
function withVideoData(collectionIndex, images) {
  let videos = getVideos(collectionIndex);
  return Object.fromEntries(Object.keys(images).map((imgPath) => [imgPath, videos[imgPath] || null]));
}

/**
 * Data of one collection: /sync-data/0.json, /ims-data/1.json, etc.
 * @param {string} pathname
 * @returns {{ json?: string } | null} without `json` if there is no such collection
 */
function getCollectionData(pathname) {
  let [, type, idx] = pathname.match(/^\/([a-z-]+)\/(\d+)\.json$/) || [];
  if (!Object.hasOwn(COLLECTION_DATA, type || '')) {
    return null;
  }
  return configs[idx] ? {
    json: JSON.stringify(COLLECTION_DATA[type](Number(idx))),
  } : {};
}

/**
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
async function handleRequest(req, res) {
  if (!isLocalRequest(req, host)) {
    reply(res, 'text/plain', '🔴 ERROR: this address is not allowed', 403);
    return;
  }

  if (handleAiImage(req, res) || await handleLocalImage(req, res)) {
    return;
  }

  let pathname = req.url.split('?')[0];
  let isGet = req.method === 'GET';

  if (isGet && pathname === '/') {
    await replyWithPage(res);
    return;
  }

  if (isGet && pathname.endsWith('CFG.js')) {
    reply(res, 'text/javascript', browserConfigModule);
    return;
  }

  let browserFile = isGet && await getBrowserFile(pathname);
  if (browserFile) {
    reply(res, browserFile.contentType, browserFile.content);
    return;
  }

  let data = isGet && getCollectionData(pathname);
  if (data) {
    let { json } = data;
    reply(res, json ? 'application/json' : 'text/plain', json ?? 'Collection not found', json ? 200 : 404);
  } else if (isGet && pathname === '/status.json') {
    reply(res, 'application/json', JSON.stringify({
      folder: process.cwd(),
      configHash,
    }));
  } else if (isGet && pathname === '/collections.json') {
    reply(res, 'application/json', JSON.stringify(configs.map(({ name, imgSrcFolder }, index) => ({
      index,
      name,
      imgSrcFolder,
    }))));
  } else if (isGet && pathname.endsWith('ims-data.json')) {
    // Legacy: return first collection's IMS data
    reply(res, 'application/json', JSON.stringify(ImsSync.getList(0)));
  } else if (isGet && pathname.endsWith('.json')) {
    // Legacy: return first collection's sync data
    reply(res, 'application/json', JSON.stringify(FolderSync.getImages()));
  } else {
    reply(res, 'text/plain', '🔴 ERROR', 404);
  }
}

const httpServer = http.createServer((req, res) => {
  handleRequest(req, res).catch((err) => {
    console.error('🔴 Request error:', err.message);
    reply(res, 'text/plain', `🔴 ${err.message}`, 500);
  });
});

const wss = new WebSocketServer({
  server: httpServer,
  verifyClient: ({ req }) => isLocalRequest(req, host),
});

let getUsedPort = () => /** @type {import('net').AddressInfo} */ (httpServer.address()).port;

/**
 * @param {WsCmdType} cmd
 * @param {any} [data]
 * @param {import('ws').WebSocket} [except]
 */
function broadcast(cmd, data = null, except) {
  let message = JSON.stringify({
    cmd,
    data,
  });
  wss.clients.forEach((client) => {
    if (client !== except && client.readyState === client.OPEN) {
      client.send(message);
    }
  });
}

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

  collectionIds.forEach((collectionIndex) => {
    let { snapshot } = Activity.get(getCollection(collectionIndex).cfg);
    if (snapshot.tasks.length) {
      send('ACTIVITY', {
        collectionIndex,
        ...snapshot,
      });
    }
  });

  let commands = createCommands(send, (cmd, data) => broadcast(cmd, data, ws), getUsedPort);

  ws.on('message', async (message) => {
    /** @type {WsMsg} */
    let wsm;
    try {
      wsm = JSON.parse(message.toString());
      if (Object.hasOwn(commands, wsm?.cmd)) {
        send('RESULT', {
          id: wsm.id,
          data: await commands[wsm.cmd](wsm.data),
        });
      }
    } catch (err) {
      console.error('🔴 WS message error:', err.message);
      send('UPDATE');
      send('TEXT', `🔴 ${err.message}`);
      send('RESULT', {
        id: wsm?.id,
        error: err.message,
      });
    }
  });
});

// Errors of the HTTP server come here too
wss.on('error', (/** @type {NodeJS.ErrnoException} */ err) => {
  console.error(`🔴 Server error: ${err.code === 'EADDRINUSE' ? `port ${port} is already in use` : err.message}`);
  process.exit(1);
});

httpServer.listen(port, host, () => {
  let usedPort = getUsedPort();
  // Lets the launcher keep the same address after a restart
  process.send?.({
    port: usedPort,
  });
  saveDashboardAddress(host, usedPort);
  collectionIds.map((id) => getCollection(id).cfg).forEach(({ name, imgSrcFolder }) => {
    console.log(`✅ [${name}] Watching: ${imgSrcFolder}`);
  });
  console.log(`✅ Cloud Images Toolkit dashboard is available at http://localhost:${usedPort}`);

  collectionIds.forEach((collectionIndex) => {
    Activity.get(getCollection(collectionIndex).cfg).onUpdate = (update) => broadcast('ACTIVITY', {
      collectionIndex,
      ...update,
      images: isVideoId(collectionIndex) ? withVideoData(collectionIndex, update.images) : update.images,
    });
  });
  FolderSync.startAll(({ done, failed }, { videoConnector }) => {
    broadcast('UPDATE');
    if (done || failed) {
      let name = videoConnector ? 'videos' : 'images';
      broadcast('TEXT', failed ? `🔴 Uploading finished, failed ${name}: ${failed}.` : 'Uploading finished successfully!');
    }
  });
  ImsSync.startAll(() => broadcast('UPDATE_IMS'));
  AiImages.onUpdate = () => broadcast('UPDATE_AI');
});

function shutdown() {
  console.log('\n🟡 Shutting down CIT...');
  wss.close();
  httpServer.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
