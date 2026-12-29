import { isVideoId } from '../../../iso/collectionId.js';
import { isOnOtherService } from '../../../iso/serviceConfig.js';
import { getLostVideosQuestion, getVideosQuestion } from '../../deleteQuestions.js';
import { getLibraryConfig, getVideoService } from '../../library.js';
import { getVersionPaths } from '../../pathsById.js';
import { getOtherServiceNames } from '../../videoMove.js';
import { WsClient } from '../../WsClient.js';

/**
 * Account of the video service and actions with the selected videos
 * @param {any} ui - `cit-ui`
 */
export function getVideoState(ui) {
  let showError = (/** @type {string} */ text) => {
    ui.$.message = `🔴 ${text}`;
  };

  /**
   * @param {WsCmdType} cmd
   * @param {object} [params]
   */
  let send = (cmd, params) => WsClient.request(cmd, {
    collectionIndex: ui.$.libraryId,
    selection: ui.$.selection,
    ...params,
  }).catch((error) => showError(error.message));

  return {
    /** @type {VideoAccount | null} It is unknown before the answer of the service */
    account: null,
    needsSignIn: false,
    isVisibilityBusy: false,

    updateAccount: async () => {
      let { libraryId } = ui.$;
      let account = isVideoId(libraryId) ? await send('GET_ACCOUNT') || null : null;
      if (libraryId === ui.$.libraryId) {
        ui.$.needsSignIn = account?.isConnected === false;
        ui.$.account = account;
      }
    },

    onSignIn: async () => {
      if (!getVideoService(ui.$.libraryId).hasSignIn) {
        // Only the key is checked
        await send('SIGN_IN');
        return;
      }
      if (!ui.$.account?.canSignIn) {
        // The user could add the file of the client in the meantime
        await ui.$.updateAccount();
      }
      let { account } = ui.$;
      if (!account?.canSignIn) {
        if (account) {
          showError(account.error);
        }
        return;
      }
      // Browsers block a page that is opened later, after the answer
      let page = window.open('', '_blank');
      if (!page) {
        showError('The browser has blocked the page of the sign-in. Allow pop-ups for this address.');
        return;
      }
      let answer = await send('SIGN_IN');
      if (answer) {
        page.opener = null;
        page.location.href = answer.url;
      } else {
        page.close();
      }
    },

    onVisibilityChange: async (/** @type {VideoVisibility} */ visibility) => {
      ui.$.isVisibilityBusy = true;
      await send('SET_VISIBILITY', {
        visibility,
      });
      ui.$.isVisibilityBusy = false;
    },

    /** Changed files are uploaded as new videos, the old ones stay */
    onChangedUpload: () => {
      let { selection, images, libraryId } = ui.$;
      let isChanged = (/** @type {CloudImageDescriptor} */ video) => video.localFile === 'changed' && !isOnOtherService(getLibraryConfig(libraryId), video);
      send('UPLOAD_CHANGED', {
        selection: selection.filter((/** @type {string} */ imgPath) => isChanged(images[imgPath])),
      });
    },

    deleteVideos: async (/** @type {string[]} */ selection) => {
      let { images, report, account, libraryId } = ui.$;
      let areLost = selection.every((imgPath) => report?.missingOnCdn.includes(imgPath));
      let versions = getVersionPaths(images, selection);
      let videoCfg = getLibraryConfig(libraryId);
      /** @type {CdnImageVersion[]} */
      let videos = selection.flatMap((imgPath) => [images[imgPath], ...images[imgPath].oldVersions || []]);
      let ownIds = videos.filter((video) => !isOnOtherService(videoCfg, video)).map(({ cdnId }) => cdnId);
      let currentIds = selection.map((imgPath) => images[imgPath].cdnId);
      let options = {
        imgPaths: selection,
        oldVersionCount: ownIds.filter((cdnId) => !currentIds.includes(cdnId)).length,
        otherServices: getOtherServiceNames(videoCfg, videos),
        service: getVideoService(libraryId),
      };
      let isAgreed = await ui.$.ask(areLost ? getLostVideosQuestion({
        ...options,
        haveFiles: selection.some((imgPath) => images[imgPath].localFile !== 'none'),
        account: account?.name,
      }) : getVideosQuestion({
        ...options,
        ...await ui.$.findImageUses(new Map(versions.filter(([cdnId]) => ownIds.includes(cdnId)))),
        isOnService: ownIds.length > 0,
        haveSubtitles: selection.some((imgPath) => Object.keys(images[imgPath].subtitles).length),
      }));
      if (isAgreed) {
        send('REMOVE', {
          selection,
        });
      }
    },

    onVideosDelete: () => ui.$.deleteVideos(ui.$.selection),
  };
}

export default getVideoState;
