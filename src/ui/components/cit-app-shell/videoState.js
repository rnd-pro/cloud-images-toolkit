import { isVideoId } from '../../../iso/collectionId.js';
import { fillTpl } from '../../../iso/fillTpl.js';
import { getVideosQuestion } from '../../deleteQuestions.js';
import { getLibraryConfig } from '../../library.js';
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

    onVideoOpen: (/** @type {import('../../getGridItems.js').GridItem} */ { id, isFolder }) => {
      let { cdnId } = ui.$.images[id] || {};
      if (isFolder) {
        ui.$.onFolderOpen(id);
      } else if (cdnId) {
        window.open(fillTpl(getLibraryConfig(ui.$.libraryId).pageUrlTemplate, {
          UID: cdnId,
        }), '_blank', 'noopener');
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
      let { selection, images } = ui.$;
      send('UPLOAD_CHANGED', {
        selection: selection.filter((/** @type {string} */ imgPath) => images[imgPath].localFile === 'changed'),
      });
    },

    onVideosDelete: async () => {
      let { selection, images } = ui.$;
      let isAgreed = await ui.$.ask(getVideosQuestion({
        imgPaths: selection,
        oldVersionCount: selection.reduce((sum, imgPath) => sum + (images[imgPath].oldVersions?.length || 0), 0),
      }));
      if (isAgreed) {
        send('REMOVE', {
          selection,
        });
      }
    },
  };
}

export default getVideoState;
