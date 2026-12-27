import { AI_SERVICES } from '../../../iso/aiServices.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getAiItems, getFinishedText, getNameFromPrompt, getOriginals, isReady } from '../../aiItems.js';
import { askLocalFile } from '../../askLocalFile.js';
import { getAiImageFile } from '../../getAiImageFile.js';
import { getLocalUrl } from '../../getLocalUrl.js';
import { getLibraryConfig } from '../../library.js';
import { getMimeType } from '../../renderEdits.js';
import { requestFile, uploadFiles } from '../../uploadFiles.js';
import { WsClient } from '../../WsClient.js';

/** @typedef {import('../../aiItems.js').AiItem} AiItem */

/**
 * Requests to the AI service and their results
 * @param {any} ui - `cit-ui`
 */
export function getAiState(ui) {
  let lastRequestId = 0;

  /**
   * @param {WsCmdType} cmd
   * @param {object} params
   */
  let send = async (cmd, params) => {
    try {
      return await WsClient.request(cmd, {
        collectionIndex: ui.$['APP/collectionIndex'],
        ...params,
      });
    } catch (error) {
      ui.$.message = `🔴 ${error.message}`;
    }
  };

  /** @returns {AiItem[]} */
  let getSelected = () => ui.$.selection.map((/** @type {string} */ id) => ui.$.aiItems[id]).filter(Boolean);

  /**
   * @param {string} id
   * @returns {boolean} a reference can be deleted later
   */
  let isAvailable = (id) => Object.hasOwn(ui.$.images, id) || Boolean(ui.$.aiItems[id]) && isReady(ui.$.aiItems[id]);

  /** @param {string[]} ids */
  let setReferences = (ids) => {
    let { maxReferences } = AI_SERVICES[getLibraryConfig(ui.$['APP/collectionIndex']).aiService];
    let references = [...new Set(ids)];
    if (references.length > maxReferences) {
      ui.$.message = `🔴 The service takes no more than ${maxReferences} references.`;
    }
    ui.$.aiReferences = references.slice(0, maxReferences);
  };

  /** @param {AiItem[]} items */
  let remove = async (items) => {
    let ids = items.map(({ id }) => id);
    let ready = items.filter(isReady);
    let hasSaved = ready.some(({ picture }) => ui.$.isInCollection(picture.savedAs));
    let isAgreed = !ready.length || await ui.$.ask({
      title: 'Delete',
      subject: getCountText(ready.length, 'picture'),
      pictures: ready.map(({ id }) => id),
      facts: [
        {
          icon: 'delete',
          text: hasSaved ? 'From the history of the AI tools' : 'From this computer, there is no other copy',
        },
        ...hasSaved ? [
          {
            icon: 'photo_library',
            text: 'Images that are saved to the collection stay there',
          },
        ] : [],
      ],
      actionText: ready.length === 1 ? 'Delete' : `Delete ${getCountText(ready.length, 'picture')}`,
      isDangerous: true,
    });
    if (isAgreed) {
      await send('AI_DELETE', {
        selection: ids,
      });
    }
  };

  /**
   * @param {string} requestId
   * @returns {AiItem[]}
   */
  let getRequestItems = (requestId) => Object.values(ui.$.aiItems).filter(({ request }) => request.id === requestId);

  /**
   * @param {AiItem[]} items
   * @param {string[]} imgPaths
   * @param {number} quality
   */
  let save = async (items, imgPaths, quality) => {
    let collectionIndex = ui.$['APP/collectionIndex'];
    /** @type {string[]} */
    let errors = [];
    for (let [index, { id, picture }] of items.entries()) {
      let imgPath = imgPaths[index];
      let error = '';
      try {
        let file = new File([
          await getAiImageFile(ui.$.getPreview(id, Infinity), picture.type, imgPath, quality),
        ], imgPath.split('/').pop());
        [error] = await uploadFiles([
          {
            imgPath,
            file,
          },
        ], collectionIndex);
      } catch (reason) {
        error = reason.message;
      }
      if (error) {
        errors.push(error);
      } else {
        await send('AI_SAVED', {
          collectionIndex,
          id,
          imgPath,
        });
      }
    }
    let text = items.length === 1 ? `Saved as ${imgPaths[0].split('/').pop()}.` : `Saved: ${getCountText(items.length, 'image')}.`;
    ui.$.message = errors.length ? `🔴 Pictures that are not saved: ${errors.length}. ${errors[0]}` : text;
  };

  /**
   * The image gets the picture, and its old version stays in the list
   * @param {AiItem} item
   * @param {string} imgPath
   * @param {number} quality
   */
  let saveVersion = async ({ id, picture }, imgPath, quality) => {
    let collectionIndex = ui.$['APP/collectionIndex'];
    try {
      let body = await getAiImageFile(ui.$.getPreview(id, Infinity), picture.type, imgPath, quality);
      let isSaved = await askLocalFile(async (isReplacing) => (await requestFile(getLocalUrl(collectionIndex, imgPath, {
        'new-version': 1,
        ...(isReplacing && {
          replace: 1,
        }),
      }), {
        method: 'PUT',
        body,
      })).json(), ui.$.ask);
      if (isSaved) {
        await send('AI_SAVED', {
          collectionIndex,
          id,
          imgPath,
        });
        ui.$.message = `Saved as a new version of ${imgPath.split('/').pop()}.`;
      }
    } catch (error) {
      ui.$.message = `🔴 The new version is not saved: ${error.message}`;
    }
  };

  return {
    /** @type {AiData | null} null before the loading */
    aiData: null,
    /** @type {Record<string, AiItem>} */
    aiItems: {},
    /** @type {import('../../aiItems.js').AiGroup[]} */
    aiGroups: [],
    aiQuery: '',
    aiPrompt: '',
    /** Paths of images and IDs of AI pictures
     * @type {string[]} */
    aiReferences: [],
    isAiStarting: false,

    isInCollection: (/** @type {string} */ imgPath) => Object.hasOwn(ui.$.images, imgPath) || ui.$.tasks.has(imgPath),

    showAiData: (/** @type {AiData | null} */ aiData) => {
      ui.$.aiItems = getAiItems(aiData?.requests || []);
      ui.$.aiData = aiData;
    },

    /** The other tabs only tell that the pictures are ready */
    updateAi: async (/** @type {(collectionIndex: number) => Promise<AiData | null>} */ load) => {
      let { aiData, 'APP/collectionIndex': collectionIndex } = ui.$;
      let requestId = ++lastRequestId;
      if (!aiData) {
        return;
      }
      let newData = await load(collectionIndex);
      if (newData && requestId === lastRequestId && aiData === ui.$.aiData) {
        ui.$.showAiData(newData);
        ui.$.message = getFinishedText(aiData, newData);
      }
    },

    onAiSettingsOpen: () => {
      ui.ref.settings.open('AI tools');
    },

    onAiStart: async () => {
      let { aiPrompt, aiReferences, aiSettings, aiData } = ui.$;
      let { aspectRatios, sizes, defaultSize } = AI_SERVICES[aiData.service];
      let { aspectRatio, size, count, isTransparent } = aiSettings;
      ui.$.isAiStarting = true;
      let id = await send('AI_START', {
        request: {
          prompt: aiPrompt,
          references: aiReferences,
          // They could be chosen for another service
          aspectRatio: aspectRatios.includes(aspectRatio) ? aspectRatio : '',
          size: sizes.includes(size) ? size : defaultSize,
          count,
          isTransparent,
        },
      });
      ui.$.isAiStarting = false;
      if (id) {
        ui.$.aiQuery = '';
        ui.$.openedId = '';
        ui.$.scrollTop();
      }
    },

    onAiStop: (/** @type {string} */ requestId) => send('AI_STOP', {
      selection: getRequestItems(requestId).filter(({ picture }) => picture.state === 'running').map(({ id }) => id),
    }),

    onAiRequestDelete: (/** @type {string} */ requestId) => remove(getRequestItems(requestId)),

    onAiDelete: () => remove(getSelected()),

    onAiUseAgain: (/** @type {string} */ requestId) => {
      let { prompt, references, aspectRatio = '', size, isTransparent = false } = getRequestItems(requestId)[0].request;
      let available = references.filter(isAvailable);
      ui.$.aiPrompt = prompt;
      ui.$.aiReferences = available;
      ui.$.aiSettings = {
        ...ui.$.aiSettings,
        aspectRatio,
        size,
        isTransparent,
      };
      let lostCount = references.length - available.length;
      if (lostCount) {
        ui.$.message = `🔴 References that are not there any more: ${lostCount}.`;
      }
    },

    /** The selected images become the references, they are not changed */
    onAiChange: async () => {
      let { selection, images } = ui.$;
      let imgPaths = selection.filter((/** @type {string} */ id) => Object.hasOwn(images, id));
      if (!await ui.$.canLeaveImage()) {
        return;
      }
      ui.$['APP/uiCtx'] = 'ai';
      ui.$.aiSettings = {
        ...ui.$.aiSettings,
        // The service takes the format of the image
        aspectRatio: '',
      };
      setReferences(imgPaths);
      ui.ref.aiPanel.focusPrompt();
    },

    onTextsSuggest: (/** @type {string[]} */ imgPaths) => {
      ui.ref.suggestTexts.open(imgPaths);
    },

    onAiReferencesPick: () => {
      ui.ref.picker.open('the request', ui.$.folder, (/** @type {string[]} */ imgPaths) => {
        setReferences([
          ...ui.$.aiReferences,
          ...imgPaths,
        ]);
      });
    },

    onAiReferencesAdd: () => {
      setReferences([
        ...ui.$.aiReferences,
        ...getSelected().filter(isReady).map(({ id }) => id),
      ]);
    },

    onAiReferenceRemove: (/** @type {string} */ id) => {
      ui.$.aiReferences = ui.$.aiReferences.filter((/** @type {string} */ item) => item !== id);
    },

    onAiSave: () => {
      let items = getSelected().filter(isReady);
      if (!items.length) {
        return;
      }
      let types = new Set(items.map(({ picture }) => getMimeType(`.${picture.type}`)));
      ui.ref.saveAs.open({
        folder: ui.$.folder,
        name: getNameFromPrompt(items[0].request.prompt),
        format: items[0].picture.type,
        count: items.length,
        canChooseFolder: true,
        picture: items[0].picture,
        originals: items.length === 1 ? getOriginals(items[0], ui.$.aiItems).filter((id) => Object.hasOwn(ui.$.images, id)) : [],
        onVersionSave: (imgPath, quality) => saveVersion(items[0], imgPath, quality),
        // A picture in its own format is saved as it is
        isCopy: (type) => types.size === 1 && types.has(type),
        onSave: (imgPaths, quality) => save(items, imgPaths, quality),
      });
    },
  };
}

export default getAiState;
