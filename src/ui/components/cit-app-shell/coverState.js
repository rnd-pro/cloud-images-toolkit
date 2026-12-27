import { getCollectionIndex } from '../../../iso/collectionId.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';
import { getCoverTarget } from '../../getCoverTarget.js';
import { getLibraryConfig } from '../../library.js';
import { loadSource } from '../../loadPicture.js';
import { getMimeType } from '../../renderEdits.js';
import { uploadFiles } from '../../uploadFiles.js';
import { WsClient } from '../../WsClient.js';

/** Video services do not take other formats */
const COVER_TYPES = [
  'jpg',
  'jpeg',
  'png',
];

/**
 * The cover of the selected video. It is an image of the same collection
 * @param {any} ui - `cit-ui`
 */
export function getCoverState(ui) {
  /** @param {(imgPath: string) => Promise<void>} action */
  let run = async (action) => {
    ui.$.isCoverBusy = true;
    try {
      await action(ui.$.selection[0]);
    } catch (error) {
      ui.$.message = `🔴 ${error.message}`;
    }
    ui.$.isCoverBusy = false;
  };

  /**
   * @param {string} imgPath - the video
   * @param {string} [coverPath] - without it the current cover is sent again
   * @param {number} [time]
   */
  let setCover = (imgPath, coverPath, time) => WsClient.request('SET_COVER', {
    collectionIndex: ui.$.libraryId,
    imgPath,
    coverPath,
    time,
  });

  /**
   * @param {string} imgPath - the video
   * @param {(type: string) => Promise<Blob>} getPicture
   * @param {number} [time] - of the frame
   */
  let saveCover = async (imgPath, getPicture, time) => {
    let { libraryId, images: videos } = ui.$;
    let collectionIndex = getCollectionIndex(libraryId);
    let cfg = getLibraryConfig(collectionIndex);
    let type = COVER_TYPES.find((name) => cfg.imgTypes.includes(name));
    if (!type) {
      throw new Error('The cover is not saved: add "jpg" to the image types in the settings.');
    }
    let picture = await getPicture(getMimeType(type));
    let { coverPath, isReplacing } = getCoverTarget({
      videos,
      imgPath,
      images: await getCloudImagesData(collectionIndex),
      folder: `${getSrcFolder(cfg)}covers/`,
      videoFolder: getSrcFolder(getLibraryConfig(libraryId)),
      type,
    });
    let [error] = await uploadFiles([
      {
        imgPath: coverPath,
        file: new File([picture], coverPath.split('/').pop()),
      },
    ], collectionIndex, isReplacing);
    if (error) {
      throw new Error(`The cover is not saved: ${error}`);
    }
    await setCover(imgPath, coverPath, time);
  };

  return {
    isCoverBusy: false,

    onCoverFrame: () => run((imgPath) => {
      let { player } = ui.ref.videoViewer;
      return saveCover(imgPath, (type) => player.getPicture(type), Number(player.time.toFixed(3)));
    }),

    onCoverChoose: () => {
      let [imgPath] = ui.$.selection;
      let collectionIndex = getCollectionIndex(ui.$.libraryId);
      ui.ref.coverPicker.choose(collectionIndex, imgPath.split('/').pop(), ui.$.images[imgPath].cover?.imgPath, (/** @type {string} */ coverPath, /** @type {string} */ cdnId) => run(async () => {
        if (COVER_TYPES.includes(coverPath.split('.').pop().toLowerCase())) {
          await setCover(imgPath, coverPath);
          return;
        }
        let picture = await loadSource({
          collectionIndex,
          imgPath: coverPath,
          source: cdnId,
        }, new AbortController().signal);
        await saveCover(imgPath, (type) => {
          let canvas = document.createElement('canvas');
          canvas.width = picture.naturalWidth;
          canvas.height = picture.naturalHeight;
          canvas.getContext('2d').drawImage(picture, 0, 0);
          URL.revokeObjectURL(picture.src);
          return new Promise((resolve) => canvas.toBlob(resolve, type, .92));
        });
      }));
    },

    onCoverRetry: () => run((imgPath) => setCover(imgPath)),
  };
}

export default getCoverState;
