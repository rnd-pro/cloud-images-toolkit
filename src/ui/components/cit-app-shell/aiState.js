import { AI_SERVICES } from '../../../iso/aiServices.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getAiItems, getFinishedText, getNameFromPrompt, isReady } from '../../aiItems.js';
import { NO_EDITS } from '../../imageEdits.js';
import { loadPicture } from '../../loadPicture.js';
import { getMimeType, renderEdits } from '../../renderEdits.js';
import { requestFile, uploadFiles } from '../../uploadFiles.js';
import { WsClient } from '../../WsClient.js';

/** @typedef {import('../../aiItems.js').AiItem} AiItem */

/**
 * @param {string} url
 * @param {string} type - of the picture
 * @param {string} imgPath - of the new file
 * @param {number} quality
 * @returns {Promise<Blob>} the picture as it was made, if the format stays
 */
async function getImageFile(url, type, imgPath, quality) {
  let mimeType = getMimeType(imgPath);
  if (getMimeType(`.${type}`) === mimeType) {
    return (await requestFile(url)).blob();
  }
  let picture = await loadPicture(url, new AbortController().signal);
  try {
    return await renderEdits(picture, {
      ...NO_EDITS,
      quality,
    }, mimeType, null);
  } finally {
    URL.revokeObjectURL(picture.src);
  }
}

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
    let { maxReferences } = AI_SERVICES[ui.$.aiData.service];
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
          await getImageFile(ui.$.getPreview(id, Infinity), picture.type, imgPath, quality),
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

  return {
    /** @type {AiData | null} null before the loading */
    aiData: null,
    /** @type {Record<string, AiItem>} */
    aiItems: {},
    /** @type {import('../../aiItems.js').AiGroup[]} */
    aiGroups: [],
    hasAiService: false,
    /** The AI Tools tab has nothing to show without a service in the settings */
    needsAiService: false,
    aiQuery: '',
    aiPrompt: '',
    /** Paths of images and IDs of AI pictures
     * @type {string[]} */
    aiReferences: [],
    isAiStarting: false,

    isInCollection: (/** @type {string} */ imgPath) => Object.hasOwn(ui.$.images, imgPath) || ui.$.tasks.has(imgPath),

    showAiData: (/** @type {AiData | null} */ aiData) => {
      ui.$.aiItems = getAiItems(aiData?.requests || []);
      ui.$.hasAiService = Boolean(aiData?.service);
      ui.$.needsAiService = Boolean(aiData) && !aiData.service;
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
        // A picture in its own format is saved as it is
        isCopy: (type) => types.size === 1 && types.has(type),
        onSave: (imgPaths, quality) => save(items, imgPaths, quality),
      });
    },
  };
}

export default getAiState;
