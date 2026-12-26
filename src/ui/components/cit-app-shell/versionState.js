import { getPreviewUrl } from '../../../iso/getImgUrl.js';
import { configs } from '../../../node/CFG.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getVersionsQuestion } from '../../deleteQuestions.js';
import { formatDate } from '../../getFacts.js';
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
      let isAgreed = result?.hasLocalChanges && await ui.$.ask({
        title: 'Replace the local file?',
        text: 'It has changes that are not uploaded. They will be lost if you use the old version.',
        actionText: 'Replace',
        isDangerous: true,
      });
      if (isAgreed) {
        send('RESTORE_VERSION', {
          ...version,
          isReplacing: true,
        });
      }
    },

    onVersionsDelete: async () => {
      let { versionId, selection } = ui.$;
      let [imgPath] = selection;
      let versions = getImage().oldVersions.filter(({ cdnId }) => !versionId || cdnId === versionId);
      let { widgetNames } = await ui.$.findWidgetUses(new Map(versions.map(({ cdnId }) => [cdnId, imgPath])));
      let isAgreed = await ui.$.ask(getVersionsQuestion({
        subject: versions.length === 1 ? `the version of ${formatDate(versions[0].uploadDate)}` : getCountText(versions.length, 'old version'),
        pictures: versions.map(({ cdnId }) => ui.$.getVersionPreview(cdnId, PREVIEW_SIZE)),
        widgetNames,
      }));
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
