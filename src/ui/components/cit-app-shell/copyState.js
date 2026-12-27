import { getCountText } from '../../../iso/getCountText.js';
import { fitRatio, getEditedParts, getPartsText } from '../../copiedEdits.js';
import { getNames } from '../../deleteQuestions.js';
import { getFullEdits, hasLight } from '../../imageEdits.js';
import { canChangeLight } from '../../LightRenderer.js';
import { getRestoring } from '../../prepareEdits.js';
import { saveImages } from '../../saveImages.js';

/** @typedef {import('../../SmallResults.js').EditedSource} EditedSource */

const RESTORING_LIMIT = 4;

/**
 * Edits of one image for the other ones
 * @param {any} ui - `cit-ui`
 */
export function getCopyState(ui) {
  /**
   * @param {string} imgPath
   * @returns {EditedSource} its edits can be not saved yet
   */
  let getImage = (imgPath) => {
    let { imageEdits, images, 'APP/collectionIndex': collectionIndex } = ui.$;
    let { cdnId, edits } = images[imgPath];
    return {
      collectionIndex,
      imgPath,
      source: edits?.source || cdnId,
      edits: imageEdits || getFullEdits(edits),
    };
  };

  return {
    /** @type {import('../../copiedEdits.js').CopiedEdits | null} */
    copiedEdits: null,

    onEditsCopy: () => {
      let { selection, images } = ui.$;
      if (selection.length !== 1) {
        ui.$.message = 'Select one image to copy its edits.';
        return;
      }
      let { edits, collectionIndex, imgPath } = getImage(selection[0]);
      let parts = getEditedParts(edits);
      if (!parts.length) {
        ui.$.message = 'This image has no edits to copy.';
        return;
      }
      ui.$.copiedEdits = {
        collectionIndex,
        imgPath,
        cdnId: images[imgPath].cdnId,
        edits,
      };
      ui.$.message = `Copied: ${getPartsText(parts).toLowerCase()}.`;
    },

    /** The window shows the results first */
    onEditsPaste: () => {
      let { copiedEdits, selection, isEditing, editPicture, isSavingEdits } = ui.$;
      if (copiedEdits?.collectionIndex !== ui.$['APP/collectionIndex']) {
        ui.$.message = 'Copy the edits of an image first.';
        return;
      }
      if (!selection.length) {
        ui.$.message = 'Select the images for the copied edits.';
        return;
      }
      if (isEditing && (!editPicture || isSavingEdits)) {
        return;
      }
      let images = selection.map(getImage);
      if ([copiedEdits, ...images].some(({ edits }) => hasLight(edits)) && !canChangeLight()) {
        ui.$.message = '🔴 Light and color need WebGL, and it is turned off in this browser.';
        return;
      }
      ui.ref.pasteEdits.open(copiedEdits, images, isEditing ? (/** @type {import('../../imageEdits.js').FullEdits} */ edits) => {
        ui.$.onEditsChange(fitRatio(edits, {
          width: editPicture.naturalWidth,
          height: editPicture.naturalHeight,
        }));
      } : null);
    },

    onOriginalsRestore: async () => {
      let imgPaths = ui.$.selection.filter((/** @type {string} */ imgPath) => ui.$.images[imgPath].edits);
      /** @type {EditedSource[]} */
      let images = imgPaths.map(getImage);
      let isOne = imgPaths.length === 1;
      let isAgreed = await ui.$.ask({
        title: isOne ? 'Back to the original of' : 'Back to the originals of',
        subject: isOne ? imgPaths[0].split('/').pop() : getCountText(imgPaths.length, 'image'),
        pictures: imgPaths,
        text: `The edited ${isOne ? 'version stays' : 'versions stay'} in the list of old versions.`,
        actionText: isOne ? 'Use the original' : 'Use the originals',
      });
      if (!isAgreed) {
        return;
      }
      /** @type {Map<string, string>} */
      let errors = new Map();
      ui.$.isVersionBusy = true;
      await saveImages(images, {
        limit: RESTORING_LIMIT,
        prepare: async (image) => getRestoring(image),
        ask: ui.$.ask,
        onState: ({ imgPath }, state, error) => {
          if (state === 'failed') {
            errors.set(imgPath.split('/').pop(), error);
          }
        },
      });
      ui.$.isVersionBusy = false;
      if (errors.size) {
        ui.$.message = `🔴 Not changed (${getNames([...errors.keys()])}): ${errors.values().next().value}`;
      }
    },
  };
}

export default getCopyState;
