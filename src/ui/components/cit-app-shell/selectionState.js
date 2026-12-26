import { sortBySubNumber } from '../../../iso/sortBySubNumber.js';
import { WsClient } from '../../WsClient.js';

/** @param {string[]} imgPaths */
let getCountText = ({ length }) => `${length} image${length === 1 ? '' : 's'}`;

/**
 * Actions with the selected images
 * @param {any} ui - `cit-ui`
 */
export function getSelectionState(ui) {
  /** @param {WsCmdType} cmd */
  let send = (cmd) => WsClient.send({
    cmd,
    data: {
      selection: ui.$.selection,
      collectionIndex: ui.$['APP/collectionIndex'],
    },
  });

  return {
    /** @type {string[]} */
    selection: [],
    selectionSize: 0,
    hasSelection: false,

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
      ui.$.message = `Selection of ${getCountText(ui.$.selection)} is copied to clipboard in JSON format`;
    },

    onRemove: async () => {
      if (window.confirm(`🟡 This will remove selected images from:\n\n- CDN\n- Local disk\n- Data file entries\n\n Are you sure?`)) {
        ui.$.message = `Removing ${getCountText(ui.$.selection)}...`;
        await send('REMOVE');
      }
    },

    onFetch: async () => {
      ui.$.message = `Fetching remote images...`;
      await send('FETCH');
    },
  };
}

export default getSelectionState;
