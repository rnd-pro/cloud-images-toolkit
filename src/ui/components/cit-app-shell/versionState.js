import { getCountText } from '../../../iso/getCountText.js';
import { askLocalFile } from '../../askLocalFile.js';
import { isOnOtherService } from '../../../iso/serviceConfig.js';
import { getForgetVersionsQuestion, getVersionsQuestion } from '../../deleteQuestions.js';
import { formatDate } from '../../getFacts.js';
import { getLibraryConfig } from '../../library.js';
import { getOtherServiceNames } from '../../videoMove.js';
import { WsClient } from '../../WsClient.js';

const PREVIEW_SIZE = 80;

/**
 * Old versions of the selected image
 * @param {any} ui - `cit-ui`
 */
export function getVersionState(ui) {
  let getImage = () => {
    let { selection, images } = ui.$;
    return selection.length === 1 ? images[selection[0]] : null;
  };

  /**
   * @param {WsCmdType} cmd
   * @param {object} params
   */
  let send = async (cmd, params) => {
    ui.$.isVersionBusy = true;
    try {
      return await WsClient.request(cmd, {
        collectionIndex: ui.$.libraryId,
        imgPath: ui.$.selection[0],
        ...params,
      });
    } catch (error) {
      ui.$.message = `🔴 ${error.message}`;
    } finally {
      ui.$.isVersionBusy = false;
    }
  };

  return {
    /** CDN ID of the old version that is shown together with the current one */
    versionId: '',
    isVersionBusy: false,

    /** The selection or the image is changed */
    updateVersion: () => {
      let { versionId } = ui.$;
      if (versionId && !getImage()?.oldVersions?.some(({ cdnId }) => cdnId === versionId)) {
        ui.$.versionId = '';
      }
    },

    onVersionSelect: (/** @type {string} */ cdnId) => {
      ui.$.versionId = cdnId === getImage().cdnId ? '' : cdnId;
    },

    onVersionUse: async () => {
      let version = {
        cdnId: ui.$.versionId,
        imgPath: ui.$.selection[0],
      };
      if (await ui.$.canLeaveImage()) {
        askLocalFile((isReplacing) => send('RESTORE_VERSION', {
          ...version,
          isReplacing,
        }), ui.$.ask);
      }
    },

    onVersionsDelete: async () => {
      let { versionId, selection, libraryId } = ui.$;
      let [imgPath] = selection;
      let versions = getImage().oldVersions.filter(({ cdnId }) => !versionId || cdnId === versionId);
      let videoCfg = getLibraryConfig(libraryId);
      let ownVersions = versions.filter(({ cdnId }) => !isOnOtherService(videoCfg, cdnId));
      let { widgetNames, videoNames } = await ui.$.findImageUses(new Map(ownVersions.map(({ cdnId }) => [cdnId, imgPath])));
      let options = {
        subject: versions.length === 1 ? `the version of ${formatDate(versions[0].uploadDate)}` : getCountText(versions.length, 'old version'),
        pictures: versions.map(({ cdnId }) => ui.$.getVersionPreview(cdnId, PREVIEW_SIZE)),
        otherServices: getOtherServiceNames(videoCfg, versions.map(({ cdnId }) => cdnId)),
      };
      let isAgreed = await ui.$.ask(ownVersions.length ? getVersionsQuestion({
        ...options,
        widgetNames,
        videoNames,
        serviceName: ui.$.serviceName,
      }) : getForgetVersionsQuestion(options));
      if (isAgreed) {
        send('DELETE_VERSIONS', {
          imgPath,
          cdnIds: versions.map(({ cdnId }) => cdnId),
        });
      }
    },
  };
}

export default getVersionState;
