import { configs } from '../../../node/CFG.js';
import { hasMark } from '../../imageEdits.js';
import { createPictureMark, createTextMark, isTextMark } from '../../imageMark.js';
import { readLastMarks, saveLastMark } from '../../lastMarks.js';
import { MarkPictures } from '../../MarkPictures.js';

/** @typedef {'' | 'text' | 'picture'} MarkKind */

/**
 * Watermark of the image that is edited
 * @param {any} ui - `cit-ui`
 */
export function getMarkState(ui) {
  /** CDN ID of the picture that is shown, or that will be shown when it is loaded */
  let shownId = '';

  let getCollectionName = () => configs[ui.$['APP/collectionIndex']].name;

  /**
   * @param {string} cdnId
   * @returns {string | undefined} an image keeps its watermark, so it can be an old version of the picture
   */
  let findPath = (cdnId) => ui.$.pathsById.get(cdnId) || Object.entries(ui.$.images).find(([, { oldVersions }]) => {
    return oldVersions?.some((version) => version.cdnId === cdnId);
  })?.[0];

  /**
   * @param {string} cdnId
   * @returns {import('../../loadPicture.js').EditSource}
   */
  let getMarkSource = (cdnId) => {
    let imgPath = findPath(cdnId);
    if (!imgPath) {
      throw new Error('it is not in the collection any more. Choose another one.');
    }
    return {
      collectionIndex: ui.$['APP/collectionIndex'],
      imgPath,
      source: cdnId,
    };
  };

  let pictures = new MarkPictures(getMarkSource);

  /** @param {ImageMark | null} mark */
  let changeMark = (mark) => {
    ui.$.onEditsChange({
      ...ui.$.imageEdits,
      mark,
    });
  };

  return {
    /** @type {HTMLImageElement | null} */
    markPicture: null,
    markPath: '',
    getMarkSource,

    /** The edits are changed */
    updateMark: async () => {
      let mark = ui.$.imageEdits?.mark || null;
      let cdnId = mark?.cdnId || '';
      if (cdnId === shownId) {
        return;
      }
      let { signal } = pictures;
      shownId = cdnId;
      ui.$.markPicture = null;
      ui.$.markPath = cdnId && findPath(cdnId) || '';
      if (!cdnId) {
        return;
      }
      try {
        let picture = await pictures.get(mark);
        if (shownId === cdnId && !signal.aborted) {
          ui.$.markPicture = picture;
        }
      } catch (error) {
        if (shownId === cdnId && !signal.aborted) {
          ui.$.message = `🔴 ${error.message}`;
        }
      }
    },

    /** @returns {Promise<HTMLImageElement | null>} for the saved file */
    getMarkPicture: () => pictures.get(ui.$.imageEdits.mark),

    clearMark: () => {
      pictures.clear();
      shownId = '';
      ui.$.markPicture = null;
      ui.$.markPath = '';
    },

    /** The next image can get the same watermark */
    rememberMark: () => {
      if (hasMark(ui.$.imageEdits)) {
        saveLastMark(getCollectionName(), ui.$.imageEdits.mark);
      }
    },

    onMarkKind: (/** @type {MarkKind} */ kind) => {
      let { mark } = ui.$.imageEdits;
      let current = !mark ? '' : isTextMark(mark) ? 'text' : 'picture';
      if (kind === current) {
        return;
      }
      // After "None" the mark of this image comes back, not the one of another image
      ui.$.rememberMark();
      let name = getCollectionName();
      let last = readLastMarks(name);
      let actions = {
        '': () => changeMark(null),
        text: () => changeMark(last.text || createTextMark(`© ${name}`)),
        picture: () => {
          let imgPath = last.picture && findPath(last.picture.cdnId);
          if (imgPath) {
            changeMark({
              ...last.picture,
              // A new watermark has the current version
              cdnId: ui.$.images[imgPath].cdnId,
            });
          } else {
            ui.$.onMarkPictureChoose();
          }
        },
      };
      actions[kind]();
    },

    onMarkPictureChoose: () => {
      let { imageEdits, markPath, folder } = ui.$;
      let look = imageEdits.mark?.cdnId ? imageEdits.mark : readLastMarks(getCollectionName()).picture;
      ui.ref.picker.choose('the watermark', markPath || folder, (/** @type {string} */ imgPath) => {
        let { cdnId } = ui.$.images[imgPath];
        changeMark({
          ...look || createPictureMark(cdnId),
          cdnId,
        });
      });
    },
  };
}

export default getMarkState;
