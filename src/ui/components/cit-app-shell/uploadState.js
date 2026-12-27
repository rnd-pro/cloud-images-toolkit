import { getLibraryConfig } from '../../library.js';
import { getNewPaths } from '../../newImages.js';
import { readDroppedFiles } from '../../readDroppedFiles.js';
import { uploadFiles } from '../../uploadFiles.js';
import { getUploadPlan, withFreeNames } from '../../uploadPlan.js';

/**
 * Adding files to the opened folder
 * @param {any} ui - `cit-ui`
 */
export function getUploadState(ui) {
  let getImgTypes = () => getLibraryConfig(ui.$.libraryId).imgTypes;

  let getTakenPaths = () => {
    let { images, tasks } = ui.$;
    return [...Object.keys(images), ...getNewPaths(images, tasks)];
  };

  /**
   * @param {import('../../uploadPlan.js').UploadFile[]} files
   * @param {boolean} [isReplacing]
   */
  let upload = async (files, isReplacing) => {
    let errors = await uploadFiles(files, ui.$.libraryId, isReplacing);
    if (errors.length) {
      ui.$.message = `🔴 Files that are not saved: ${errors.length}. ${errors[0]}`;
    }
  };

  /**
   * @param {import('../../readDroppedFiles.js').SourceFile[]} sources
   * @param {string} folder
   */
  let addFiles = (sources, folder) => {
    let imgTypes = getImgTypes();
    let files = sources.filter(({ path }) => imgTypes.includes(path.split('.').pop().toLowerCase()));
    if (!files.length) {
      ui.$.message = `🔴 These files are not added. Supported types: ${imgTypes.join(', ')}`;
      return;
    }
    let { newFiles, conflicts } = getUploadPlan(files, folder, getTakenPaths());
    ui.$.conflicts = conflicts;
    // The files go to the opened folder
    ui.$.onProblemsClose();
    upload(newFiles);
  };

  return {
    /**
     * Files with the names of existing images, the user decides what to do with them
     * @type {import('../../uploadPlan.js').UploadFile[]}
     */
    conflicts: [],

    getTakenPaths,

    onUploadClick: () => {
      ui.ref.fileInput.accept = getImgTypes().map((type) => `.${type}`).join(',');
      ui.ref.fileInput.click();
    },

    onFilesChosen: () => {
      addFiles([...ui.ref.fileInput.files].map((file) => ({
        path: file.name,
        file,
      })), ui.$.folder);
      ui.ref.fileInput.value = '';
    },

    onFilesDrop: async (/** @type {DataTransfer} */ dataTransfer) => {
      let { folder, needsVideoService, 'APP/uiCtx': uiCtx } = ui.$;
      if (['images', 'video'].includes(uiCtx) && !needsVideoService) {
        addFiles(await readDroppedFiles(dataTransfer), folder);
      }
    },

    onReplace: (/** @type {import('../../uploadPlan.js').UploadFile[]} */ files) => {
      upload(files, true);
    },

    onKeepBoth: (/** @type {import('../../uploadPlan.js').UploadFile[]} */ files) => {
      upload(withFreeNames(files, getTakenPaths()));
    },
  };
}

export default getUploadState;
