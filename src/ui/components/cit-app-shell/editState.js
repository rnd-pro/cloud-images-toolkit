import { askLocalFile } from '../../askLocalFile.js';
import { EditHistory } from '../../EditHistory.js';
import { getEditsText, getFullEdits, hasLight } from '../../imageEdits.js';
import { canChangeLight } from '../../LightRenderer.js';
import { loadSource } from '../../loadPicture.js';
import { prepareEdits } from '../../prepareEdits.js';
import { canSaveType, getMimeType, renderEdits } from '../../renderEdits.js';
import { uploadFiles } from '../../uploadFiles.js';
import { getMarkState } from './markState.js';

/** @typedef {import('../../imageEdits.js').FullEdits} FullEdits */

/** @typedef {'' | 'crop' | 'light' | 'mark'} EditTool */

/** The saved picture is shown a little later if the CDN is slow */
const SHOW_LIMIT = 5000;

/** @typedef {import('../../loadPicture.js').EditSource & { loading: AbortController }} EditSession */

/**
 * Editing of the opened image. It starts with the first tool and stays until the changes are saved or dropped
 * @param {any} ui - `cit-ui`
 */
export function getEditState(ui) {
  /** @type {EditHistory<FullEdits>} */
  let history = new EditHistory();

  /**
   * A new object each time, so the answers for a closed image are ignored
   * @type {EditSession | null}
   */
  let session = null;

  /**
   * An empty text of a watermark is not saved, but it can be typed
   * @param {FullEdits} edits
   */
  let getState = (edits) => getEditsText(edits) + JSON.stringify(edits.mark);

  let hasChanges = () => {
    let { editPicture, imageEdits, images } = ui.$;
    return Boolean(editPicture) && getEditsText(imageEdits) !== getEditsText(getFullEdits(images[session.imgPath]?.edits));
  };

  let hasUnsavedChanges = () => hasChanges() && !ui.$.isSavingEdits;

  let updateStatus = () => {
    let { editPicture, imageEdits, isSavingEdits } = ui.$;
    let isChanged = hasChanges();
    // Without any edits the original becomes current again, there is nothing to save
    let canSave = isChanged && (getEditsText(imageEdits) === '{}' || canSaveType(getMimeType(session.imgPath)));
    ui.$.canSaveEdits = canSave && !isSavingEdits;
    ui.$.canUndoEdits = history.canUndo && !isSavingEdits;
    ui.$.canRedoEdits = history.canRedo && !isSavingEdits;
    if (!editPicture) {
      ui.$.editStatus = 'loading';
    } else if (isSavingEdits) {
      ui.$.editStatus = 'saving';
    } else {
      ui.$.editStatus = isChanged ? 'not saved' : '';
    }
  };

  /** @param {FullEdits} edits */
  let show = (edits) => {
    ui.$.imageEdits = edits;
    ui.$.updateMark();
    updateStatus();
  };

  /** @param {boolean} isSaving */
  let setSaving = (isSaving) => {
    ui.$.isSavingEdits = isSaving;
    updateStatus();
  };

  let stop = () => {
    if (!session) {
      return;
    }
    let { editPicture } = ui.$;
    session.loading.abort();
    session = null;
    ui.$.editTool = '';
    ui.$.isComparing = false;
    ui.$.editPicture = null;
    ui.$.imageEdits = null;
    ui.$.clearMark();
    ui.$.canSaveEdits = false;
    ui.$.canUndoEdits = false;
    ui.$.canRedoEdits = false;
    ui.$.isSavingEdits = false;
    ui.$.isEditing = false;
    if (editPicture) {
      URL.revokeObjectURL(editPicture.src);
    }
  };

  let start = async () => {
    let imgPath = ui.$.openedId;
    let { cdnId, edits } = ui.$.images[imgPath];
    let current = {
      imgPath,
      source: edits?.source || cdnId,
      collectionIndex: ui.$['APP/collectionIndex'],
      loading: new AbortController(),
    };
    session = current;
    history.reset(getFullEdits(edits));
    ui.$.isEditing = true;
    show(getFullEdits(edits));
    try {
      let picture = await loadSource(current, current.loading.signal);
      if (session === current) {
        ui.$.editPicture = picture;
        updateStatus();
      }
    } catch (error) {
      if (session === current) {
        stop();
        ui.$.message = `🔴 The image can not be edited: ${error.message}`;
      }
    }
  };

  /**
   * The viewer is behind the editor, so the old picture is not seen again
   * @param {string} oldId - CDN ID of the version that was shown
   */
  let waitForViewer = async (oldId) => {
    /** @type {PromiseWithResolvers<void>} */
    let shown = Promise.withResolvers();
    let subscription = ui.sub('shownId', () => {
      if (ui.ref.viewer.versionId !== oldId) {
        shown.resolve();
      }
    });
    let timeout = window.setTimeout(shown.resolve, SHOW_LIMIT);
    await shown.promise;
    window.clearTimeout(timeout);
    subscription.remove();
  };

  /**
   * @param {(current: EditSession) => Promise<boolean>} save - returns false if nothing is saved
   */
  let finishWith = async (save) => {
    let current = session;
    setSaving(true);
    try {
      if (await save(current) && session === current) {
        stop();
      }
    } catch (error) {
      ui.$.message = `🔴 The image is not saved: ${error.message}`;
    }
    if (session === current) {
      setSaving(false);
    }
  };

  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges()) {
      e.preventDefault();
    }
  });

  return {
    ...getMarkState(ui),
    /** The opened image has the format of a picture that can be changed */
    canEditImage: false,
    /**
     * The chosen tool, its settings are in the right panel
     * @type {EditTool}
     */
    editTool: '',
    /** The original is at the left of a divider */
    isComparing: false,
    isEditing: false,
    /** The editor covers the viewer */
    isEditorShown: false,
    /**
     * The original
     * @type {HTMLImageElement | null}
     */
    editPicture: null,
    /**
     * Each change makes a new object
     * @type {FullEdits | null}
     */
    imageEdits: null,
    editStatus: '',
    isSavingEdits: false,
    canSaveEdits: false,
    canUndoEdits: false,
    canRedoEdits: false,

    /** Another image is opened, or its data is changed */
    updateEditing: () => {
      let { openedId, images } = ui.$;
      ui.$.canEditImage = Boolean(images[openedId]?.cdnId && getMimeType(openedId));
      if (session?.imgPath !== openedId) {
        stop();
      } else {
        updateStatus();
      }
    },

    /** @returns {Promise<boolean>} */
    canLeaveImage: async () => {
      let canLeave = !hasUnsavedChanges() || await ui.$.ask({
        title: 'Close the image?',
        text: 'Its changes are not saved, and they will be lost.',
        actionText: 'Close without saving',
        isDangerous: true,
      });
      if (canLeave) {
        stop();
      }
      return canLeave;
    },

    onEditToolClick: (/** @type {EditTool} */ tool) => {
      let needsLight = tool === 'light' || hasLight(getFullEdits(ui.$.images[ui.$.openedId]?.edits));
      if (ui.$.editTool === tool) {
        ui.$.onEditToolClose();
      } else if (needsLight && !canChangeLight()) {
        ui.$.message = '🔴 Light and color need WebGL, and it is turned off in this browser.';
      } else if (ui.$.canEditImage) {
        ui.$.isPlaying = false;
        ui.$.versionId = '';
        ui.$.editTool = tool;
        if (!session) {
          start();
        }
      }
    },

    onEditToolClose: () => {
      if (hasChanges()) {
        ui.$.editTool = '';
      } else {
        stop();
      }
    },

    /** The crop tool shows the whole original anyway */
    onCompareClick: () => {
      if (ui.$.editPicture && ui.$.editTool !== 'crop') {
        ui.$.isComparing = !ui.$.isComparing;
      }
    },

    onEditsChange: (/** @type {FullEdits} */ edits, /** @type {string} */ field, isDrag = false) => {
      if (ui.$.editPicture && !ui.$.isSavingEdits && getState(edits) !== getState(ui.$.imageEdits)) {
        let isMarkChanged = edits.mark !== ui.$.imageEdits.mark;
        history.add(edits, field, isDrag);
        show(edits);
        if (isMarkChanged) {
          ui.$.rememberMark();
        }
      }
    },

    onEditsUndo: () => {
      if (ui.$.canUndoEdits) {
        show(history.step(-1));
      }
    },

    onEditsRedo: () => {
      if (ui.$.canRedoEdits) {
        show(history.step(1));
      }
    },

    onEditsSave: () => {
      if (!ui.$.canSaveEdits) {
        return;
      }
      finishWith(async (current) => {
        let { versionId } = ui.ref.viewer;
        let { editPicture: picture, imageEdits: edits } = ui.$;
        let isSaved = await askLocalFile(await prepareEdits({
          ...current,
          picture,
          edits,
          markPicture: await ui.$.getMarkPicture(),
        }), ui.$.ask);
        if (isSaved && session === current) {
          await waitForViewer(versionId);
        }
        return isSaved;
      });
    },

    onSaveAsOpen: () => {
      let { imgPath } = session;
      let nameStart = imgPath.lastIndexOf('/') + 1;
      let extensionStart = imgPath.lastIndexOf('.');
      ui.ref.saveAs.open({
        folder: imgPath.slice(0, nameStart),
        name: `${imgPath.slice(nameStart, extensionStart)}-edited`,
        format: imgPath.slice(extensionStart + 1).toLowerCase(),
        quality: ui.$.imageEdits.quality,
        onSave: ([newPath], quality) => ui.$.onEditsSaveAs(newPath, quality),
      });
    },

    onEditsSaveAs: (/** @type {string} */ imgPath, /** @type {number} */ quality) => finishWith(async ({ collectionIndex }) => {
      let { editPicture, imageEdits } = ui.$;
      let blob = await renderEdits(editPicture, {
        ...imageEdits,
        quality,
      }, getMimeType(imgPath), await ui.$.getMarkPicture());
      let name = imgPath.split('/').pop();
      let [error] = await uploadFiles([
        {
          imgPath,
          file: new File([blob], name),
        },
      ], collectionIndex);
      if (error) {
        throw new Error(error);
      }
      ui.$.message = `Saved as ${name}.`;
      return true;
    }),
  };
}

export default getEditState;
