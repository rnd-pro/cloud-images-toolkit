/** What is shown now: a list, or an opened image, video, widget or story */
export function getViewState() {
  return {
    /** An image, a widget or a story is shown instead of the grid */
    isItemOpen: false,
    isWidgetShown: false,
    isStoryShown: false,
    isImageShown: false,
    isVideoShown: false,
    isGridShown: true,
    areProblemsShown: false,
    areAiResultsShown: false,
    /** The grid shows folders of images or videos */
    isBrowsing: false,
  };
}

/**
 * @param {any} ui - `cit-ui`
 * @returns {boolean} files in folders
 */
export let isFileView = (ui) => ['images', 'video'].includes(ui.$['APP/uiCtx']) && !ui.$.needsVideoService;

/** @param {any} ui - `cit-ui` */
export function followViews(ui) {
  ['openedId', 'isWidgetOpen', 'isStoryOpen', 'isProblemsOpen', 'needsVideoService', 'APP/uiCtx'].forEach((name) => {
    ui.sub(name, () => {
      let { openedId, isProblemsOpen, isWidgetOpen, isStoryOpen, 'APP/uiCtx': uiCtx } = ui.$;
      ui.$.isWidgetShown = uiCtx === 'ims' && isWidgetOpen;
      ui.$.isStoryShown = uiCtx === 'stories' && isStoryOpen;
      ui.$.isVideoShown = uiCtx === 'video' && Boolean(openedId);
      ui.$.isImageShown = Boolean(openedId) && !ui.$.isVideoShown;
      ui.$.isItemOpen = ui.$.isWidgetShown || ui.$.isStoryShown || Boolean(openedId);
      ui.$.areAiResultsShown = uiCtx === 'ai' && !openedId;
      ui.$.isGridShown = !ui.$.isItemOpen && !isProblemsOpen && uiCtx !== 'ai';
      ui.$.areProblemsShown = isProblemsOpen && !openedId;
      ui.$.isBrowsing = isFileView(ui) && ui.$.isGridShown;
    });
  });

  ['isStoryShown', 'isMapOpen', 'isTestRun', 'sceneId'].forEach((name) => {
    ui.sub(name, () => {
      let { isStoryShown, isMapOpen, isTestRun, sceneId } = ui.$;
      let isMapShown = isStoryShown && isMapOpen && !isTestRun && Boolean(sceneId);
      ui.set$({
        isMapShown,
        isSceneShown: isStoryShown && !isMapShown,
      });
    });
  });
}

export default getViewState;
