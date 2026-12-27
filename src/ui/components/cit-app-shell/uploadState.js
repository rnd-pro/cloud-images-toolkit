import { isVideoId } from '../../../iso/collectionId.js';
import { isSubtitlePath, SUBTITLE_TYPES } from '../../../iso/subtitleFiles.js';
import { getLibraryConfig } from '../../library.js';
import { getNames } from '../../deleteQuestions.js';
import { getNewPaths } from '../../newImages.js';
import { readDroppedFiles } from '../../readDroppedFiles.js';
import { uploadFiles } from '../../uploadFiles.js';
import { getSubtitlePlan, getUploadPlan, withFreeNames } from '../../uploadPlan.js';

/**
 * Adding files to the opened folder
 * @param {any} ui - `cit-ui`
 */
export function getUploadState(ui) {
  let getTypes = () => [
    ...getLibraryConfig(ui.$.libraryId).imgTypes,
    ...isVideoId(ui.$.libraryId) ? SUBTITLE_TYPES : [],
  ];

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
    let types = getTypes();
    let files = sources.filter(({ path }) => types.includes(path.split('.').pop().toLowerCase()));
    if (!files.length) {
      ui.$.message = `🔴 These files are not added. Supported types: ${types.join(', ')}`;
      return;
    }
    let subtitles = files.filter(({ path }) => isSubtitlePath(path));
    if (ui.$.openedId && files.length === 1 && subtitles.length) {
      ui.$.onSubtitlesAdd(files[0].file);
      return;
    }
    let takenPaths = getTakenPaths();
    let { newFiles, conflicts } = getUploadPlan(files.filter((file) => !subtitles.includes(file)), folder, takenPaths);
    let { newFiles: newSubtitles, unknownNames } = getSubtitlePlan(subtitles, folder, [
      ...takenPaths,
      ...newFiles.map(({ imgPath }) => imgPath),
    ]);
    ui.$.conflicts = conflicts;
    if (unknownNames.length) {
      ui.$.message = `🔴 No video for the subtitles ${getNames(unknownNames)}. They need its name and a language, such as pump-tour.en.vtt`;
    }
    // The files go to the opened folder
    ui.$.onProblemsClose();
    upload([
      ...newFiles,
      ...newSubtitles,
    ]);
  };

  return {
    /**
     * Files with the names of existing images, the user decides what to do with them
     * @type {import('../../uploadPlan.js').UploadFile[]}
     */
    conflicts: [],

    getTakenPaths,

    onUploadClick: () => {
      ui.ref.fileInput.accept = getTypes().map((type) => `.${type}`).join(',');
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
