import { getCountText } from '../iso/getCountText.js';
import { Activity } from './Activity.js';
import { AiImages } from './ai/AiImages.js';
import { describeImage } from './ai/describeImage.js';
import { saveAiImage } from './ai/saveAiImage.js';
import { checkCollection } from './checkCollection.js';
import { getCollection } from './CFG.js';
import FolderSync from './FolderSync.js';
import ImsSync from './ImsSync.js';
import { getErrorMessage } from './request.js';
import { saveProfiles } from './saveProfiles.js';
import { setCover } from './setCover.js';
import { StorySync } from './StorySync.js';
import { updateWidgets } from './updateWidgets.js';
import { deleteVersions, restoreVersion } from './versionActions.js';
import { setVisibility } from './videoActions.js';

/**
 * Commands of one connected dashboard
 * @param {(cmd: WsCmdType, data?: any) => void} send - answers to this dashboard
 * @param {(cmd: WsCmdType, data?: any) => void} sendToOthers - notifies the other opened dashboards
 * @param {() => number} getPort - port of the dashboard
 * @returns {Partial<Record<WsCmdType, (data: any) => Promise<any>>>} the results are for other CIT processes, see `openDashboard.js`
 */
export function createCommands(send, sendToOthers, getPort) {

  /**
   * @param {string} successText
   * @param {SyncResult} result
   */
  let sendResult = (successText, { done, failed }) => {
    send('UPDATE');
    send('TEXT', failed ? `🔴 Processed: ${done}, failed: ${failed}.` : successText);
  };

  /** @param {CollectionId} collectionIndex */
  let getAiImages = (collectionIndex) => {
    let { ai } = getCollection(collectionIndex).cfg;
    if (!ai) {
      throw new Error('No AI service is chosen in the settings');
    }
    return AiImages.get(ai);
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
    UPLOAD_CHANGED: async (data) => FolderSync.uploadChanged(data.selection, data.collectionIndex),
    MOVE_VIDEOS: async (data) => FolderSync.moveVideos(data.selection, data.collectionIndex),
    UPDATE_WIDGETS: async ({ collectionIndex }) => {
      let result = updateWidgets(collectionIndex);
      let storiesText = result.stories ? ` and ${getCountText(result.stories, 'story')}` : '';
      send('TEXT', `Updated: ${getCountText(result.widgets, 'widget')}${storiesText}.`);
      send('UPDATE_IMS');
      sendToOthers('UPDATE_IMS');
      return result;
    },
    GET_ACCOUNT: async ({ collectionIndex }) => {
      let { cfg, videoConnector } = getCollection(collectionIndex);
      return videoConnector.getAccount(cfg, Activity.get(cfg).request);
    },
    SIGN_IN: async ({ collectionIndex }) => {
      let { cfg, videoConnector } = getCollection(collectionIndex);
      let { request } = Activity.get(cfg);
      let startWork = async () => {
        [
          send,
          sendToOthers,
        ].forEach((notify) => notify('UPDATE'));
        send('TEXT', `${videoConnector.name} is connected.`);
        FolderSync.sync(collectionIndex);
        await FolderSync.updateVideos(collectionIndex);
      };
      if (!videoConnector.signIn) {
        // The user has added the key
        let { isConnected, error } = await videoConnector.getAccount(cfg, request);
        if (!isConnected) {
          throw new Error(error);
        }
        await startWork();
        return {};
      }
      let { url, result } = await videoConnector.signIn(cfg, request);
      result.then(startWork).catch((error) => send('TEXT', `🔴 ${error.message}`));
      return {
        url,
      };
    },
    SET_VISIBILITY: async ({ selection, visibility, collectionIndex }) => {
      let { failed, errors } = await setVisibility(selection, visibility, collectionIndex);
      send('UPDATE');
      sendToOthers('UPDATE');
      if (failed) {
        send('TEXT', `🔴 Videos that are not changed: ${failed}. ${errors[0]}`);
      }
    },
    SET_COVER: async (data) => {
      await setCover(data);
      send('UPDATE');
      sendToOthers('UPDATE');
      await FolderSync.getVideoStates(data.collectionIndex).sendCovers();
    },
    RETRY_SUBTITLES: async ({ imgPath, collectionIndex }) => {
      await FolderSync.getVideoStates(collectionIndex).sendSubtitles({
        isForced: true,
        retryPath: imgPath,
      });
    },
    REMOVE_SUBTITLES: async ({ imgPath, language, collectionIndex }) => FolderSync.getVideoStates(collectionIndex).removeSubtitles(imgPath, language),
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
    SAVE_STORY: async (data) => {
      StorySync.save(data.id, data.files, data.collectionIndex, data.revision);
      send('TEXT', 'Story saved.');
      send('UPDATE_IMS');
    },
    DELETE_STORY: async (data) => {
      StorySync.delete(data.id, data.collectionIndex);
      send('TEXT', 'Story deleted.');
      send('UPDATE_IMS');
    },
    PUB_DATA_IMG: async (/** @type {WsMsgData} */ msgData) => {
      await FolderSync.saveImage(msgData.localPath, msgData.imgData, msgData.collectionIndex);
      send('TEXT', 'File saved locally. Uploading to CDN...');
    },
    AI_START: async ({ collectionIndex, request, isAgent }) => getAiImages(collectionIndex).start(request, getCollection(collectionIndex), isAgent),
    AI_READ: async ({ collectionIndex, requestId, timeout }) => {
      let images = getAiImages(collectionIndex);
      return requestId ? images.read(requestId, timeout) : {
        requests: images.list(),
      };
    },
    AI_SAVE: async ({ collectionIndex, id, name }) => saveAiImage({
      collectionIndex: collectionIndex || 0,
      id,
      name,
    }),
    AI_STOP: async ({ collectionIndex, selection }) => getAiImages(collectionIndex).stop(selection),
    AI_DELETE: async ({ collectionIndex, selection }) => getAiImages(collectionIndex).delete(selection),
    AI_SAVED: async ({ collectionIndex, id, imgPath }) => getAiImages(collectionIndex).markSaved(id, imgPath),
    // The reason is shown at the image. An error would also be a message, and there can be many of them
    AI_DESCRIBE: ({ collectionIndex, imgPath }) => describeImage(imgPath, getCollection(collectionIndex)).catch((error) => ({
      error: getErrorMessage(error),
    })),
    SAVE_CONFIG: async ({ profiles }) => {
      if (AiImages.isBusy) {
        throw new Error('CIT restarts after saving, and the AI service is still making pictures. Wait for them, or stop them.');
      }
      let { errors, port } = await saveProfiles(profiles, getPort());
      if (!errors.length) {
        setTimeout(() => {
          [
            send,
            sendToOthers,
          ].forEach((notify) => notify('RELOAD', {
            port,
          }));
          setTimeout(() => process.exit(2), 200);
        }, 500);
      }
      return errors;
    },
  };
}

export default createCommands;
