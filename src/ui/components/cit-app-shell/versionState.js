import { getPreviewUrl } from '../../../iso/getImgUrl.js';
import { configs } from '../../../node/CFG.js';
import { WsClient } from '../../WsClient.js';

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
        collectionIndex: ui.$['APP/collectionIndex'],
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

    getVersionPreview: (/** @type {string} */ cdnId, /** @type {number} */ size) => {
      return getPreviewUrl(configs[ui.$['APP/collectionIndex']], cdnId, size * window.devicePixelRatio);
    },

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
      let result = await send('RESTORE_VERSION', version);
      if (result?.hasLocalChanges && window.confirm('🟡 The local file has changes that are not uploaded, and they will be lost.\n\nReplace it with the old version?')) {
        send('RESTORE_VERSION', {
          ...version,
          isReplacing: true,
        });
      }
    },

    onVersionsDelete: () => {
      let { versionId } = ui.$;
      let cdnIds = versionId ? [versionId] : getImage().oldVersions.map(({ cdnId }) => cdnId);
      let name = cdnIds.length === 1 ? 'this old version' : `${cdnIds.length} old versions`;
      if (window.confirm(`🟡 Delete ${name} from the CDN? Published pages that still use ${cdnIds.length === 1 ? 'it' : 'them'} will show a broken picture. The current version stays.`)) {
        send('DELETE_VERSIONS', {
          cdnIds,
        });
      }
    },
  };
}

export default getVersionState;
