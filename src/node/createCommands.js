import fs from 'fs';
import { Activity } from './Activity.js';
import { checkCollection } from './checkCollection.js';
import { configs, getCollection, profiles } from './CFG.js';
import { createCollection } from './createCollection.js';
import { writeFileSafely } from './files.js';
import FolderSync from './FolderSync.js';
import ImsSync from './ImsSync.js';
import { deleteVersions, restoreVersion } from './versionActions.js';

/**
 * Commands of one connected dashboard
 * @param {(cmd: WsCmdType, data?: any) => void} send - answers to this dashboard
 * @param {(cmd: WsCmdType, data?: any) => void} sendToOthers - notifies the other opened dashboards
 * @returns {Partial<Record<WsCmdType, (data: any) => Promise<any>>>} the results are for other CIT processes, see `openDashboard.js`
 */
export function createCommands(send, sendToOthers) {

  /**
   * @param {string} successText
   * @param {SyncResult} result
   */
  let sendResult = (successText, { done, failed }) => {
    send('UPDATE');
    send('TEXT', failed ? `🔴 Processed: ${done}, failed: ${failed}.` : successText);
  };

  return {
    FETCH: async (data) => {
      let selection = data?.selection || data;
      if (!Array.isArray(selection)) {
        return;
      }
      let result = await FolderSync.fetch(selection, data.collectionIndex);
      sendResult('Remote images are downloaded.', result);
      return result;
    },
    REMOVE: async (data) => {
      let selection = data?.selection || data;
      if (!Array.isArray(selection)) {
        return;
      }
      let result = await FolderSync.remove(selection, data.collectionIndex);
      sendResult('Selection is removed.', result);
      sendToOthers('UPDATE');
      return result;
    },
    RETRY: async (data) => FolderSync.retry(data.selection, data.collectionIndex),
    DISCARD: async (data) => FolderSync.discard(data.selection, data.collectionIndex),
    CLEAR_ACTIVITY: async (data) => Activity.get(getCollection(data.collectionIndex).cfg).clear(data.state),
    SYNC: async (data) => data?.collectionIndex === undefined ? FolderSync.syncAll() : FolderSync.sync(data.collectionIndex),
    UPLOAD_AGAIN: async (data) => FolderSync.uploadAgain(data.selection, data.collectionIndex),
    CHECK: async ({ collectionIndex }) => checkCollection(getCollection(collectionIndex), {
      onProgress: (done, total) => send('CHECK', {
        collectionIndex,
        done,
        total,
      }),
    }),
    RESTORE_VERSION: async (data) => {
      let result = await restoreVersion(getCollection(data.collectionIndex), data);
      if (!result.hasLocalChanges) {
        send('UPDATE');
        send('TEXT', 'The old version is used again.');
        sendToOthers('UPDATE');
      }
      return result;
    },
    DELETE_VERSIONS: async (data) => {
      let result = await deleteVersions(getCollection(data.collectionIndex), data);
      let { done, failed, errors } = result;
      send('UPDATE');
      send('TEXT', failed ? `🔴 Versions that are not deleted: ${failed}. ${errors[0]}` : `Deleted versions: ${done}.`);
      sendToOthers('UPDATE');
      return result;
    },
    EDIT: async (data) => {
      FolderSync.edit(data?.update || data, data?.collectionIndex);
      if (!data?.isSilent) {
        send('TEXT', 'Data updated.');
      }
      sendToOthers('UPDATE');
    },
    SAVE_IMS: async (/** @type {WsMsgData} */ msgData) => {
      ImsSync.save(msgData.hash, msgData.srcData, msgData.collectionIndex);
      send('TEXT', 'Widget saved.');
      send('UPDATE_IMS');
    },
    DELETE_IMS: async (data) => {
      ImsSync.delete(typeof data === 'string' ? data : data?.hash, data?.collectionIndex);
      send('TEXT', 'Widget deleted.');
      send('UPDATE_IMS');
    },
    PUB_DATA_IMG: async (/** @type {WsMsgData} */ msgData) => {
      await FolderSync.saveImage(msgData.localPath, msgData.imgData, msgData.collectionIndex);
      send('TEXT', 'File saved locally. Uploading to CDN...');
    },
    SAVE_CONFIG: async (/** @type {WsMsgData} */ msgData) => {
      let idx = msgData.collectionIndex ?? 0;
      let newCfg = msgData.config;
      if (newCfg?.constructor !== Object || !configs[idx]) {
        throw new Error('Invalid collection profile');
      }
      // CIT does not start with a wrong config, so it has to be checked before saving
      await createCollection(newCfg, idx);
      if (profiles[idx].apiKey) {
        // The browser does not get it
        newCfg.apiKey = profiles[idx].apiKey;
      }
      let rawCfg = JSON.parse(fs.readFileSync('cit-config.json', 'utf8'));
      if (Array.isArray(rawCfg)) {
        rawCfg[idx] = newCfg;
      } else {
        // Fallback for single object configs
        rawCfg = newCfg;
      }
      writeFileSafely('cit-config.json', JSON.stringify(rawCfg, null, 2));
      send('TEXT', 'Collection profile saved! Restarting CIT server...');
      setTimeout(() => {
        send('RELOAD');
        sendToOthers('RELOAD');
        setTimeout(() => process.exit(2), 200);
      }, 500);
    },
  };
}

export default createCommands;
