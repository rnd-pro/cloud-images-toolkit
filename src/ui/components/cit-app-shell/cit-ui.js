import Symbiote from '@symbiotejs/symbiote';
export { default as AppData } from '../../data/AppData.js';

import '../exports.js';

import { TOKENS_CSS } from '../../styles/tokens.js';
import { CONTROLS_CSS } from '../../styles/controls.js';
import { FIELDS_CSS } from '../../styles/fields.js';
import { STAGE_CSS } from '../../styles/stage.js';
import { CIT_UI_CSS } from './css.js';
import { CIT_UI_TPL } from './tpl.js';
import { getActivityState } from './activityState.js';
import { getCopyState } from './copyState.js';
import { getCoverState } from './coverState.js';
import { getEditState } from './editState.js';
import { getImageState } from './imageState.js';
import { getLibraryState } from './libraryState.js';
import { LIST_VIEWS } from './listViews.js';
import { getPlayerState } from './playerState.js';
import { getProblemsState } from './problemsState.js';
import { getSelectionState } from './selectionState.js';
import { getStoryState } from './storyState.js';
import { followSubtitles, getSubtitleState } from './subtitleState.js';
import { getUploadState } from './uploadState.js';
import { getVersionState } from './versionState.js';
import { getVideoState } from './videoState.js';
import { getWidgetState } from './widgetState.js';

import { getCountText, getPlural } from '../../../iso/getCountText.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { WsClient } from '../../WsClient.js';
import { getFolderTree } from '../../getFolderTree.js';
import { getCloudImagesData, getVideosData } from '../../getCloudImagesData.js';
import { getLibraryConfig } from '../../library.js';
import { getStories } from '../../getStories.js';
import { getWidgets } from '../../getWidgets.js';
import { getProblemGroups, getProblemsText } from '../../problemGroups.js';
import { getNewPaths, withNewImages } from '../../newImages.js';
import { getPathsById } from '../../pathsById.js';
import { initShortcuts } from '../../shortcuts.js';
import { VIEW_SETTINGS, readViewSettings, saveViewSettings } from '../../viewSettings.js';

class CitUi extends Symbiote {

  /** Only the last requested data is shown */
  #dataRequestId = 0;

  /** The images of the active collection are here, not the ones of the previous collection */
  #isLoaded = false;

  /**
   * Images of the grid that are not uploaded yet
   * @type {Set<string>}
   */
  #newPaths = new Set();

  init$ = {
    ...readViewSettings(),
    ...getLibraryState(this),
    ...getImageState(this),
    ...getActivityState(this),
    ...getUploadState(this),
    ...getSelectionState(this),
    ...getVersionState(this),
    ...getEditState(this),
    ...getCopyState(this),
    ...getProblemsState(this),
    ...getWidgetState(this),
    ...getStoryState(this),
    ...getVideoState(this),
    ...getPlayerState(this),
    ...getCoverState(this),
    ...getSubtitleState(this),
    /** @type {import('../../getGridItems.js').GridItem[]} */
    gridItems: [],
    /**
     * Uploaded images of the grid without the ones in its folders
     * @type {string[]}
     */
    imgPaths: [],
    isFiltered: false,
    emptyTitle: '',
    emptyText: '',
    emptyIcon: '',
    hasItems: true,
    /** An image, a widget or a story is shown instead of the grid */
    isItemOpen: false,
    isWidgetShown: false,
    isStoryShown: false,
    isImageShown: false,
    isVideoShown: false,
    isGridShown: true,
    areProblemsShown: false,
    /** The grid shows folders of images or videos */
    isBrowsing: false,
    itemsInfo: '',
    message: '',
    folderTree: null,

    canLeave: async () => await this.$.canLeaveWidget() && await this.$.canLeaveStory() && await this.$.canLeaveImage(),

    ask: (/** @type {import('../cit-question/cit-question.js').Question} */ question) => {
      return this.ref.question.ask(question);
    },

    onSettingsOpen: () => {
      this.ref.settings.open();
    },

    onVideoSettingsOpen: () => {
      this.ref.settings.open('Video');
    },

    onShortcutsOpen: () => {
      this.ref.shortcuts.open();
    },

    onFilterReset: () => {
      this.#resetFilter();
    },

    onItemOpen: (/** @type {import('../../getGridItems.js').GridItem} */ item) => {
      let openers = {
        images: () => this.$.onImageOpen(item),
        ims: () => this.$.onWidgetOpen(item.id),
        stories: () => this.$.onStoryOpen(item.id),
        video: () => this.$.onImageOpen(item),
      };
      openers[this.$['APP/uiCtx']]();
    },

    scrollToSelection: () => {
      this.grids.forEach((grid) => grid.scrollToSelection());
    },

    scrollTop: () => {
      this.scroller.scrollTop = 0;
    },

    scrollBottom: () => {
      this.scroller.scrollTop = this.scroller.scrollHeight;
    },

    reloadData: () => {
      if (this.$.isProblemsOpen) {
        this.$.onCheck();
      } else {
        this.#loadData();
      }
    },

    onFolderOpen: async (/** @type {string} */ path) => {
      if (this.$.openedId && path === this.$.folder) {
        this.$.onImageClose();
        return;
      }
      if (!await this.$.canLeaveImage()) {
        return;
      }
      this.$.openedId = '';
      this.$.scrollTop();
      this.$.folder = path;
    },

    onFolderUp: () => {
      let { folder, openedId, isProblemsOpen } = this.$;
      if (openedId) {
        this.$.onImageClose();
      } else if (isProblemsOpen) {
        this.$.onProblemsClose();
      } else if (folder !== getSrcFolder(this.#cfg)) {
        this.$.onFolderOpen(folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1));
      }
    },

    onTreeToggle: () => {
      this.$.isTreeFolded = !this.$.isTreeFolded;
    },

    onSceneListToggle: () => {
      this.$.areScenesFolded = !this.$.areScenesFolded;
    },
  }

  /** The visible list */
  get scroller() {
    return this.$.isProblemsOpen ? this.ref.problems : this.ref.viewport;
  }

  /** @returns {import('../cit-image-grid/cit-image-grid.js').ImageGrid[]} */
  get grids() {
    return [...this.scroller.querySelectorAll('cit-image-grid')];
  }

  /** Files in folders */
  get #isFileView() {
    return ['images', 'video'].includes(this.$['APP/uiCtx']) && !this.$.needsVideoService;
  }

  /** Lists of items that are made of images */
  get #isWidgetView() {
    return ['ims', 'stories'].includes(this.$['APP/uiCtx']);
  }

  /** @returns {Record<string, any>} items of the current list by their keys */
  get #savedItems() {
    let { images, widgets, stories } = this.$;
    return {
      images,
      ims: widgets,
      stories,
      video: images,
    }[this.$['APP/uiCtx']];
  }

  get #cfg() {
    return getLibraryConfig(this.$.libraryId);
  }

  #resetFilter() {
    this.$.query = '';
    this.$.filterTags = [];
    this.$.withoutDescription = false;
    this.$.widgetQuery = '';
    this.$.widgetTypes = [];
    this.$.storyQuery = '';
  }

  #resetSelection() {
    this.$.openedId = '';
    this.$.selection = [];
  }

  async #loadData() {
    let requestId = ++this.#dataRequestId;
    let isWidgetView = this.#isWidgetView;
    if (!isWidgetView && !this.#isFileView) {
      return;
    }
    let { libraryId, 'APP/collectionIndex': collectionIndex } = this.$;
    this.$.updateAccount();
    let [images, widgets, stories, videos] = await Promise.all([
      getCloudImagesData(libraryId, (text) => this.$.message = `🔴 ${text}`),
      isWidgetView ? getWidgets(collectionIndex) : this.$.widgets,
      isWidgetView ? getStories(collectionIndex) : this.$.stories,
      isWidgetView ? getVideosData(collectionIndex) : {},
    ]);
    if (requestId !== this.#dataRequestId) {
      return;
    }
    this.#isLoaded = true;
    this.$.stories = stories;
    this.$.widgets = widgets;
    this.#showImages(images, videos);
    this.$.updateOpenedWidget();
    this.$.updateOpenedStory();
  }

  /**
   * @param {Object<string, CloudImageDescriptor>} images
   * @param {Object<string, CloudImageDescriptor>} [videos] - only their names are needed
   */
  #showImages(images, videos = {}) {
    let { imgPaths, openedId, tasks } = this.$;
    this.#newPaths = new Set(getNewPaths(images, tasks));
    this.$.folderTree = getFolderTree(withNewImages(images, tasks), getSrcFolder(this.#cfg));
    this.$.pathsById = getPathsById(images, videos);
    this.$.images = images;
    this.#updateGrid();
    let selection = this.$.selection.filter((key) => Object.hasOwn(this.#savedItems, key));
    // The same selection must not reset a description that is being typed
    if (selection.length < this.$.selection.length) {
      this.$.selection = selection;
    }
    if (openedId && !Object.hasOwn(images, openedId)) {
      this.$.openedId = this.$.imgPaths[Math.min(imgPaths.indexOf(openedId), this.$.imgPaths.length - 1)] || '';
    }
  }

  /** @param {ActivityUpdate['images']} [changes] */
  #showActivity(changes = {}) {
    let { images } = this.$;
    let { tasks } = this.$.activities.get(this.$.libraryId);
    let isChanged = Object.keys(changes).length > 0 || this.#newPaths.symmetricDifference(new Set(getNewPaths(images, tasks))).size > 0;
    if (isChanged && this.#isLoaded && this.#isFileView) {
      this.#showImages(Object.fromEntries(Object.entries({
        ...images,
        ...changes,
      }).filter(([, image]) => image)));
    }
    this.$.tasks = tasks;
    if (this.$.isProblemsOpen) {
      this.#updateGrid();
    }
  }

  #showProblems() {
    let { report, images, tasks } = this.$;
    let groups = report ? getProblemGroups(report, images, tasks) : [];
    let count = groups.reduce((sum, group) => sum + group.count, 0);
    this.$.problemGroups = groups;
    // An image can have several problems
    this.$.gridItems = [...new Map(groups.flatMap(({ gridItems }) => gridItems.map((item) => [item.id, item]))).values()];
    this.$.imgPaths = this.$.gridItems.flatMap(({ content }) => content);
    this.$.itemsInfo = report ? getProblemsText(report, count) : '';
  }

  #updateGrid() {
    if (!this.#isLoaded) {
      return;
    }
    if (this.$.isProblemsOpen) {
      this.#showProblems();
      return;
    }
    let { gridItems, name, isFiltered, emptyIcon, emptyText } = LIST_VIEWS[this.$['APP/uiCtx']](this.$, getSrcFolder(this.#cfg));
    let size = gridItems.reduce((sum, { content, newPaths }) => sum + content.length + newPaths.length, 0);
    this.$.isFiltered = isFiltered;
    this.$.itemsInfo = `${getCountText(size, name)}${isFiltered ? ' found' : ''}`;
    this.$.hasItems = size > 0;
    this.$.emptyIcon = emptyIcon;
    this.$.emptyTitle = isFiltered ? 'Nothing found' : `No ${getPlural(name)} yet`;
    this.$.emptyText = emptyText;
    this.$.gridItems = gridItems;
    if (!this.#isWidgetView) {
      this.$.imgPaths = gridItems.filter(({ isFolder, content }) => !isFolder && content.length).map(({ id }) => id);
    }
  }

  /** The other components must not look for the items of the previous view */
  #clearGrid() {
    this.#isLoaded = false;
    this.$.gridItems = [];
    this.$.imgPaths = [];
    this.$.itemsInfo = '';
    this.$.hasItems = true;
  }

  renderCallback() {
    this.sub('APP/uiCtx', () => {
      this.#clearGrid();
      this.$.isProblemsOpen = false;
      this.#resetSelection();
      this.$.openLibrary();
      this.$.showCheck();
      this.#showActivity();
      this.$.scrollTop();
      this.#loadData();
    });

    this.sub('APP/collectionIndex', () => {
      this.#clearGrid();
      this.$.isWidgetOpen = false;
      this.$.isStoryOpen = false;
      this.$.isProblemsOpen = false;
      this.$.widgets = {};
      this.$.stories = {};
      this.#resetSelection();
      this.#resetFilter();
      this.$.openLibrary(true);
      this.$.showCheck();
      this.#showActivity();
      this.#loadData();
    }, false);

    ['openedId', 'isWidgetOpen', 'isStoryOpen', 'isProblemsOpen', 'needsVideoService', 'APP/uiCtx'].forEach((name) => {
      this.sub(name, () => {
        let { openedId, isProblemsOpen, isWidgetOpen, isStoryOpen, 'APP/uiCtx': uiCtx } = this.$;
        this.$.isWidgetShown = uiCtx === 'ims' && isWidgetOpen;
        this.$.isStoryShown = uiCtx === 'stories' && isStoryOpen;
        this.$.isVideoShown = uiCtx === 'video' && Boolean(openedId);
        this.$.isImageShown = Boolean(openedId) && !this.$.isVideoShown;
        this.$.isItemOpen = this.$.isWidgetShown || this.$.isStoryShown || Boolean(openedId);
        this.$.isGridShown = !this.$.isItemOpen && !isProblemsOpen;
        this.$.areProblemsShown = isProblemsOpen && !openedId;
        this.$.isBrowsing = this.#isFileView && this.$.isGridShown;
      });
    });

    ['isStoryShown', 'isMapOpen', 'isTestRun', 'sceneId'].forEach((name) => {
      this.sub(name, () => {
        let { isStoryShown, isMapOpen, isTestRun, sceneId } = this.$;
        let isMapShown = isStoryShown && isMapOpen && !isTestRun && Boolean(sceneId);
        this.set$({
          isMapShown,
          isSceneShown: isStoryShown && !isMapShown,
        });
      });
    });

    this.sub('isProblemsOpen', () => {
      this.#resetSelection();
      this.#updateGrid();
    }, false);

    ['report', 'account'].forEach((name) => {
      this.sub(name, () => this.#updateGrid(), false);
    });

    ['selection', 'images'].forEach((name) => {
      this.sub(name, () => this.$.updateVersion(), false);
    });

    ['openedId', 'images'].forEach((name) => {
      this.sub(name, () => this.$.updateEditing(), false);
    });

    ['folder', 'query', 'filterTags', 'withoutDescription'].forEach((name) => {
      this.sub(name, () => {
        this.#resetSelection();
        this.#updateGrid();
      }, false);
    });

    ['widgetQuery', 'widgetTypes', 'storyQuery'].forEach((name) => {
      this.sub(name, () => {
        this.$.selection = [];
        this.#updateGrid();
      }, false);
    });

    ['sortBy', 'isSortReversed', 'videoSortBy', 'isVideoSortReversed', 'widgetSortBy', 'isWidgetSortReversed', 'storySortBy', 'isStorySortReversed'].forEach((name) => {
      this.sub(name, () => this.#updateGrid(), false);
    });

    this.sub('ground', (ground) => {
      this.setAttribute('ground', ground);
    });

    VIEW_SETTINGS.forEach((name) => {
      this.sub(name, () => saveViewSettings(this.$), false);
    });

    this.sub('selection', (val) => {
      this.$.selectionSize = val.length;
      this.$.hasSelection = val.length > 0;
    });

    this.sub('openedId', (imgPath) => {
      if (imgPath) {
        this.$.selection = [imgPath];
      }
    }, false);

    followSubtitles(this);

    WsClient.onUpdateIms(() => {
      if (this.#isWidgetView) {
        this.#loadData();
      }
    });

    WsClient.onUpdate(() => {
      this.#loadData();
    });

    WsClient.onText((text) => {
      this.$.message = text;
    });

    WsClient.onStatus((status) => {
      if (status === 'disconnected') {
        this.$.resetActivities();
        this.#showActivity();
        this.notify('activities');
      }
    });

    WsClient.onActivity((update) => {
      this.$.updateActivity(update);
      this.$.updateReport(update);
      if (update.collectionIndex === this.$.libraryId) {
        this.#showActivity(update.images);
      }
      // After the images: the list shows them too
      this.notify('activities');
    });

    WsClient.connect().catch(() => {});

    initShortcuts(this.$);
  }

}

CitUi.bindAttributes({
  data: 'data',
  config: 'config',
});

CitUi.rootStyles = TOKENS_CSS;
CitUi.addRootStyles(CONTROLS_CSS);
CitUi.addRootStyles(FIELDS_CSS);
CitUi.addRootStyles(STAGE_CSS);
CitUi.addRootStyles(CIT_UI_CSS);
CitUi.template = CIT_UI_TPL;

CitUi.reg('cit-ui');

