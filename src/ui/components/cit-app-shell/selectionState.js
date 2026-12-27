import { configs, videoConfigs } from '../../../node/CFG.js';
import { getVideoId } from '../../../iso/collectionId.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { sortBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getImagesQuestion } from '../../deleteQuestions.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';
import { getWidgets } from '../../getWidgets.js';
import { getItemName } from '../../library.js';
import { getWidgetUses } from '../../getWidgetUses.js';
import { getWidgetName } from '../../widgetItems.js';
import { WsClient } from '../../WsClient.js';

/**
 * Actions with the selected images
 * @param {any} ui - `cit-ui`
 */
export function getSelectionState(ui) {
  /**
   * @param {WsCmdType} cmd
   * @param {string[]} [selection]
   */
  let send = (cmd, selection = ui.$.selection) => WsClient.send({
    cmd,
    data: {
      selection,
      collectionIndex: ui.$['APP/collectionIndex'],
    },
  });

  return {
    /** @type {string[]} */
    selection: [],
    selectionSize: 0,
    hasSelection: false,

    /**
     * @param {Map<string, string>} imagesById - image paths by the IDs of their CDN copies
     * @returns {Promise<{ usedCount: number, widgetNames: string[], videoNames: string[] }>} `videoNames` have the images as covers
     */
    findImageUses: async (imagesById) => {
      let collectionIndex = ui.$['APP/collectionIndex'];
      let videoId = getVideoId(collectionIndex);
      let [allWidgets, videos] = await Promise.all([
        getWidgets(collectionIndex),
        Object.hasOwn(videoConfigs, videoId) ? getCloudImagesData(videoId) : {},
      ]);
      let { images, widgets } = getWidgetUses(allWidgets, imagesById);
      return {
        videoNames: Object.keys(videos).filter((imgPath) => imagesById.has(videos[imgPath].cover?.cdnId)).map((imgPath) => imgPath.split('/').pop()),
        usedCount: images.size,
        widgetNames: widgets.map((data) => getWidgetName(data, ui.$.pathsById, getSrcFolder(configs[collectionIndex]))),
      };
    },

    selectAll: () => {
      ui.$.selection = [...new Set(ui.$.gridItems.flatMap(({ content }) => content))];
    },

    deselectAll: () => {
      ui.$.selection = [];
    },

    copySelectionJson: async () => {
      let selection = sortBySubNumber(ui.$.selection).map((path) => {
        return ui.$.images[path].cdnId;
      });
      await navigator.clipboard.writeText(JSON.stringify(selection, undefined, 2));
      ui.$.message = `Selection of ${getCountText(ui.$.selection.length, getItemName(ui.$.libraryId))} is copied to clipboard in JSON format`;
    },

    onRemove: async () => {
      let { selection, images } = ui.$;
      let versions = selection.flatMap((imgPath) => [
        images[imgPath],
        ...images[imgPath].oldVersions || [],
      ].map(({ cdnId }) => [cdnId, imgPath]));
      let isAgreed = await ui.$.ask(getImagesQuestion({
        imgPaths: selection,
        oldVersionCount: versions.length - selection.length,
        ...await ui.$.findImageUses(new Map(versions)),
      }));
      if (isAgreed) {
        await send('REMOVE', selection);
      }
    },

    onFetch: async () => {
      await send('FETCH');
    },
  };
}

export default getSelectionState;
