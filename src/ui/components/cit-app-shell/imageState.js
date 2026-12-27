/**
 * State and actions of the image that is opened instead of the grid
 * @param {any} ui - `cit-ui`
 */
export function getImageState(ui) {
  let gridTop = 0;

  let getZoomTarget = () => {
    if (ui.$.isMapShown) {
      return ui.ref.storyMap;
    }
    if (ui.$.isVideoShown) {
      return ui.ref.videoViewer;
    }
    return ui.$.isEditorShown ? ui.ref.imageEditor : ui.ref.viewer;
  };

  return {
    openedId: '',
    /** The opened image after its loading */
    shownId: '',
    isPlaying: false,
    zoom: '',
    /** @type {import('../../imageView.js').ImagePart | null} */
    visiblePart: null,

    onImageOpen: (/** @type {import('../../getGridItems.js').GridItem} */ { id, isFolder, content }) => {
      if (isFolder) {
        ui.$.onFolderOpen(id);
      } else if (content.length) {
        gridTop = ui.scroller.scrollTop;
        ui.$.openedId = id;
      }
    },

    onSelectionOpen: () => {
      if (ui.$.openedId) {
        return;
      }
      let selected = new Set(ui.$.selection);
      let items = ui.$.gridItems.filter(({ content }) => {
        return content.length && content.every((imgPath) => selected.has(imgPath));
      });
      if (items.length === 1) {
        ui.$.onItemOpen(items[0]);
      }
    },

    onImageClose: async () => {
      if (!await ui.$.canLeaveImage()) {
        return;
      }
      ui.$.openedId = '';
      ui.scroller.scrollTop = gridTop;
      ui.grids.forEach((grid) => grid.showSelection());
    },

    onImageStep: (/** @type {number} */ step, isPlaying = false) => {
      let { imgPaths, openedId } = ui.$;
      if (!isPlaying) {
        ui.$.isPlaying = false;
      }
      ui.$.openedId = imgPaths.at((imgPaths.indexOf(openedId) + step) % imgPaths.length) || openedId;
    },

    onPlay: () => {
      ui.$.isPlaying = !ui.$.isPlaying;
    },

    onTabOpen: () => {
      window.open(ui.$.getPreview(ui.$.openedId, Infinity), '_blank');
    },

    onZoomIn: () => {
      getZoomTarget().zoomBy(1);
    },

    onZoomOut: () => {
      getZoomTarget().zoomBy(-1);
    },

    onZoomToFit: () => {
      getZoomTarget().zoomToFit();
    },

    onZoomToActualSize: () => {
      getZoomTarget().zoomToActualSize();
    },

    onViewMove: (/** @type {number} */ x, /** @type {number} */ y) => {
      ui.ref.viewer.moveTo(x, y);
    },
  };
}

export default getImageState;
