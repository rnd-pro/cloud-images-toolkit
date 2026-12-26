import Symbiote from '@symbiotejs/symbiote';
export { default as AppData } from '../../data/AppData.js';

import '../exports.js';

import { TOKENS_CSS } from '../../styles/tokens.js';
import { CONTROLS_CSS } from '../../styles/controls.js';
import { CIT_UI_CSS } from './css.js';
import { CIT_UI_TPL } from './tpl.js';
import { getActivityState } from './activityState.js';
import { getImageState } from './imageState.js';
import { getUploadState } from './uploadState.js';
import { getWidgetState } from './widgetState.js';

import { CFG, configs } from '../../../node/CFG.js';
import { getPreviewUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { WsClient } from '../../WsClient.js';
import { sortBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getGridItems } from '../../getGridItems.js';
import { getFolderTree } from '../../getFolderTree.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';
import { getLocalUrl } from '../../getLocalUrl.js';
import { getWidgetItems } from '../../widgetItems.js';
import { getWidgets } from '../../getWidgets.js';
import { getNewPaths, withNewImages } from '../../newImages.js';
import { initShortcuts } from '../../shortcuts.js';
import { VIEW_SETTINGS, readViewSettings, saveViewSettings } from '../../viewSettings.js';

/**
 * 
 * @param {Array} arr 
 * @returns 
 */
function s(arr) {
  return arr.length > 1 ? 's' : '';
}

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
    ...getImageState(this),
    ...getActivityState(this),
    ...getUploadState(this),
    ...getWidgetState(this),
    /** @type {Object<string, CloudImageDescriptor>} */
    images: {},
    /** @type {import('../../getGridItems.js').GridItem[]} */
    gridItems: [],
    /**
     * Uploaded images of the grid without the ones in its folders
     * @type {string[]}
     */
    imgPaths: [],
    folder: getSrcFolder(CFG),
    query: '',
    /** @type {string[]} */
    filterTags: [],
    withoutDescription: false,
    isFiltered: false,
    emptyTitle: '',
    emptyText: '',
    emptyIcon: '',
    hasItems: true,
    /** An image or a widget is shown instead of the grid */
    isItemOpen: false,
    isWidgetShown: false,
    selection: [],
    selectionSize: 0,
    hasSelection: false,
    itemsInfo: '',
    message: '',
    folderTree: null,

    onFilterReset: () => {
      this.#resetFilter();
    },

    selectAll: () => {
      this.$.selection = this.$.gridItems.flatMap(({ content }) => content);
    },

    deselectAll: () => {
      this.$.selection = [];
    },

    copySelectionJson: async () => {
      let selection = sortBySubNumber(this.$.selection).map((path) => {
        return this.$.images[path].cdnId;
      });
      await navigator.clipboard.writeText(JSON.stringify(selection, undefined, 2));
      this.$.message = `Selection of ${this.$.selection.length} image${s(this.$.selection)} is copied to clipboard in JSON format`;
    },

    onItemOpen: (/** @type {import('../../getGridItems.js').GridItem} */ item) => {
      if (this.#isWidgetList) {
        this.$.onWidgetOpen(item.id);
      } else {
        this.$.onImageOpen(item);
      }
    },

    getPreview: (/** @type {string} */ imgPath, /** @type {number} */ size) => {
      let task = this.$.tasks.get(imgPath);
      if (task?.type === 'upload' && task.state !== 'done') {
        return getLocalUrl(this.$['APP/collectionIndex'], imgPath, {
          time: task.time,
        });
      }
      let image = this.$.images[imgPath];
      if (image) {
        return getPreviewUrl(this.#cfg, image.cdnId, size * window.devicePixelRatio);
      }
      // Widgets can have pictures that are not in the collection
      return URL.canParse(imgPath) ? imgPath : '';
    },

    scrollToSelection: () => {
      this.ref.grid.scrollToSelection();
    },

    scrollTop: () => {
      this.ref.viewport.scrollTop = 0;
    },

    scrollBottom: () => {
      this.ref.viewport.scrollTop = this.ref.viewport.scrollHeight;
    },

    onRemove: async () => {
      if (window.confirm(`🟡 This will remove selected images from:\n\n- CDN\n- Local disk\n- Data file entries\n\n Are you sure?`)) {
        this.$.message = `Removing ${this.$.selection.length} image${this.$.selection.length > 1 ? 's' : ''}...`;
        await WsClient.send({
          cmd: 'REMOVE',
          data: { selection: this.$.selection, collectionIndex: this.$['APP/collectionIndex'] },
        });
      }
    },

    onFetch: async () => {
      this.$.message = `Fetching remote images...`;
      await WsClient.send({
        cmd: 'FETCH',
        data: { selection: this.$.selection, collectionIndex: this.$['APP/collectionIndex'] },
      });
    },

    reloadData: () => {
      this.#loadData();
    },

    onFolderOpen: (/** @type {string} */ path) => {
      if (this.$.openedId && path === this.$.folder) {
        this.$.onImageClose();
        return;
      }
      this.$.openedId = '';
      this.$.scrollTop();
      this.$.folder = path;
    },

    onFolderUp: () => {
      let { folder, openedId } = this.$;
      if (openedId) {
        this.$.onImageClose();
      } else if (folder !== getSrcFolder(this.#cfg)) {
        this.$.onFolderOpen(folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1));
      }
    },

    onTreeToggle: () => {
      this.$.isTreeFolded = !this.$.isTreeFolded;
    },
  }

  get #isWidgetList() {
    return this.$['APP/uiCtx'] === 'ims';
  }

  get #cfg() {
    return configs[this.$['APP/collectionIndex']] || CFG;
  }

  #resetFilter() {
    this.$.query = '';
    this.$.filterTags = [];
    this.$.withoutDescription = false;
    this.$.widgetQuery = '';
    this.$.widgetTypes = [];
  }

  #resetSelection() {
    this.$.openedId = '';
    this.$.selection = [];
  }

  async #loadData() {
    let requestId = ++this.#dataRequestId;
    let isWidgetList = this.#isWidgetList;
    if (!isWidgetList && this.$['APP/uiCtx'] !== 'images') {
      return;
    }
    let collectionIndex = this.$['APP/collectionIndex'];
    let [images, widgets] = await Promise.all([
      getCloudImagesData(collectionIndex, (text) => this.$.message = text),
      isWidgetList ? getWidgets(collectionIndex) : this.$.widgets,
    ]);
    if (requestId !== this.#dataRequestId) {
      return;
    }
    this.#isLoaded = true;
    this.$.widgets = widgets;
    this.#showImages(images);
    this.$.updateOpenedWidget();
  }

  /** @param {Object<string, CloudImageDescriptor>} images */
  #showImages(images) {
    let { imgPaths, openedId, tasks } = this.$;
    this.#newPaths = new Set(getNewPaths(images, tasks));
    this.$.folderTree = getFolderTree(withNewImages(images, tasks), getSrcFolder(this.#cfg));
    this.$.pathsById = new Map(Object.entries(images).map(([imgPath, { cdnId }]) => [cdnId, imgPath]));
    this.$.images = images;
    this.#updateGrid();
    let items = this.#isWidgetList ? this.$.widgets : images;
    let selection = this.$.selection.filter((key) => Object.hasOwn(items, key));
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
    let { tasks } = this.$.activities[this.$['APP/collectionIndex']];
    let isChanged = Object.keys(changes).length > 0 || this.#newPaths.symmetricDifference(new Set(getNewPaths(images, tasks))).size > 0;
    if (isChanged && this.#isLoaded && this.$['APP/uiCtx'] === 'images') {
      this.#showImages(Object.fromEntries(Object.entries({
        ...images,
        ...changes,
      }).filter(([, image]) => image)));
    }
    this.$.tasks = tasks;
  }

  #getImageItems() {
    let { folder, query, filterTags, withoutDescription, sortBy, isSortReversed } = this.$;
    return getGridItems(withNewImages(this.$.images, this.$.tasks), {
      srcFolder: getSrcFolder(this.#cfg),
      folder,
      query,
      tags: filterTags,
      withoutDescription,
      sortBy,
      isSortReversed,
    });
  }

  #getWidgetItems() {
    let { widgets, pathsById, widgetQuery, widgetTypes, widgetSortBy, isWidgetSortReversed } = this.$;
    return getWidgetItems(widgets, {
      pathsById,
      srcFolder: getSrcFolder(this.#cfg),
      query: widgetQuery,
      types: widgetTypes,
      sortBy: widgetSortBy,
      isSortReversed: isWidgetSortReversed,
    });
  }

  /**
   * @param {import('../../getGridItems.js').GridItem[]} gridItems
   * @param {{ name: string, isFiltered: boolean, emptyIcon: string, emptyText: string }} view
   */
  #showGridItems(gridItems, { name, isFiltered, emptyIcon, emptyText }) {
    let size = gridItems.reduce((sum, { content, newPaths }) => sum + content.length + newPaths.length, 0);
    this.$.isFiltered = isFiltered;
    this.$.itemsInfo = `${size} ${name}${size === 1 ? '' : 's'}${isFiltered ? ' found' : ''}`;
    this.$.hasItems = size > 0;
    this.$.emptyIcon = emptyIcon;
    this.$.emptyTitle = isFiltered ? 'Nothing found' : `No ${name}s yet`;
    this.$.emptyText = emptyText;
    this.$.gridItems = gridItems;
  }

  #updateGrid() {
    if (!this.#isLoaded) {
      return;
    }
    let { folder, query, filterTags, withoutDescription, widgetQuery, widgetTypes } = this.$;
    if (this.#isWidgetList) {
      let isFiltered = Boolean(widgetQuery || widgetTypes.length);
      this.#showGridItems(this.#getWidgetItems(), {
        name: 'widget',
        isFiltered,
        emptyIcon: 'animated_images',
        emptyText: isFiltered ? '' : 'Press New widget, or select images and choose a type in Create widget',
      });
    } else {
      let isFiltered = Boolean(query || filterTags.length || withoutDescription);
      this.#showGridItems(this.#getImageItems(), {
        name: 'image',
        isFiltered,
        emptyIcon: 'photo_library',
        emptyText: isFiltered ? folder : `Drop images here, press Upload, or put files into ${folder}`,
      });
      this.$.imgPaths = this.$.gridItems.filter(({ isFolder, content }) => !isFolder && content.length).map(({ id }) => id);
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
      this.#resetSelection();
      this.$.scrollTop();
      this.#loadData();
    });

    this.sub('APP/collectionIndex', () => {
      this.#clearGrid();
      this.$.isWidgetOpen = false;
      this.$.images = {};
      this.$.widgets = {};
      this.#showActivity();
      this.#resetSelection();
      this.#resetFilter();
      this.$.folder = getSrcFolder(this.#cfg);
      this.#loadData();
    }, false);

    ['openedId', 'isWidgetOpen', 'APP/uiCtx'].forEach((name) => {
      this.sub(name, () => {
        this.$.isWidgetShown = this.#isWidgetList && this.$.isWidgetOpen;
        this.$.isItemOpen = this.$.isWidgetShown || Boolean(this.$.openedId);
      });
    });

    ['folder', 'query', 'filterTags', 'withoutDescription'].forEach((name) => {
      this.sub(name, () => {
        this.#resetSelection();
        this.#updateGrid();
      }, false);
    });

    ['widgetQuery', 'widgetTypes'].forEach((name) => {
      this.sub(name, () => {
        this.$.selection = [];
        this.#updateGrid();
      }, false);
    });

    ['sortBy', 'isSortReversed', 'widgetSortBy', 'isWidgetSortReversed'].forEach((name) => {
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

    WsClient.onUpdateIms(() => {
      if (this.#isWidgetList) {
        this.#loadData();
      }
    });

    WsClient.onUpdate(() => {
      this.$.message = `Update processed.`;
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
      if (update.collectionIndex === this.$['APP/collectionIndex']) {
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
CitUi.addRootStyles(CIT_UI_CSS);
CitUi.template = CIT_UI_TPL;

CitUi.reg('cit-ui');

