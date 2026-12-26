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

import { CFG, configs } from '../../../node/CFG.js';
import { getPreviewUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { WsClient } from '../../WsClient.js';
import { sortBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getGridItems } from '../../getGridItems.js';
import { getFolderTree } from '../../getFolderTree.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';
import { getImsData } from '../../getImsData.js';
import { getLocalUrl } from '../../getLocalUrl.js';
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
    imsRenderData: {},
    hasItems: true,
    hasImsItems: false,
    selection: [],
    selectionSize: 0,
    hasSelection: false,
    itemsInfo: '',
    currentId: '',
    current: null,
    message: '',
    imsComposerActive: false,
    currentImsType: '',
    folderTree: null,

    onFilterReset: () => {
      this.#resetFilter();
    },

    selectAll: () => {
      this.$.selection = this.$['APP/uiCtx'] === 'ims'
        ? Object.keys(this.$.imsRenderData)
        : this.$.gridItems.flatMap(({ content }) => content);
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

    getPreview: (/** @type {string} */ imgPath, /** @type {number} */ size) => {
      let task = this.$.tasks.get(imgPath);
      if (task?.type === 'upload' && task.state !== 'done') {
        return getLocalUrl(this.$['APP/collectionIndex'], imgPath, {
          time: task.time,
        });
      }
      let image = this.$.images[imgPath];
      return image ? getPreviewUrl(this.#cfg, image.cdnId, size * window.devicePixelRatio) : '';
    },

    scrollToSelection: () => {
      this.ref.grid.scrollToSelection();
    },

    scrollToCurrent: () => {
      this.querySelector('cit-ims-item[current]')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    },

    scrollTop: () => {
      this.ref.viewport.scrollTop = 0;
    },

    scrollBottom: () => {
      this.ref.viewport.scrollTop = this.ref.viewport.scrollHeight;
    },

    clearCurrent: () => {
      this.$.currentId = '';
    },

    onInvertBg: () => {
      this.$.ground = this.$.ground === 'light' ? 'dark' : 'light';
    },

    loadImsData: () => {
      this.loadImsData();
    },

    onImsDelete: async () => {
      if (window.confirm(`🟡 This will remove selected IMS widgets. Are you sure?`)) {
        this.$.message = `Removing ${this.$.selection.length} widget${this.$.selection.length > 1 ? 's' : ''}...`;
        for (let hash of this.$.selection) {
          await WsClient.send({
            cmd: 'DELETE_IMS',
            data: { hash, collectionIndex: this.$['APP/collectionIndex'] },
          });
        }
        this.loadImsData();
      }
    },

    onImsEdit: () => {
      if (this.$.current) {
        /** @type {import('../cit-ims-composer/ims-composer.js').ImsComposer} */ 
        let composer = document.querySelector('cit-ims-composer');
        let imsData = this.$.current.imsData;
        composer.open(imsData);
      }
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

    onImsTypeSelected: (e) => {
      let imsType = e.target.getAttribute('type');
      if (imsType) {
        this.$.currentImsType = imsType;
        this.$.imsComposerActive = true;
      }
    },

    onImsDraftsOpen: (e) => {
      let imsType = e.target.getAttribute('ims-type');
      if (imsType) {
        this.$.currentImsType = imsType;
        this.$.imsComposerActive = true;
      }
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

  get #cfg() {
    return configs[this.$['APP/collectionIndex']] || CFG;
  }

  #resetFilter() {
    this.$.query = '';
    this.$.filterTags = [];
    this.$.withoutDescription = false;
  }

  #resetSelection() {
    this.$.openedId = '';
    this.$.selection = [];
    this.$.currentId = '';
  }

  async #loadData() {
    if (this.$['APP/uiCtx'] === 'images') {
      await this.#loadImages();
    } else if (this.$['APP/uiCtx'] === 'ims') {
      await this.loadImsData();
    }
  }

  async #loadImages() {
    let requestId = ++this.#dataRequestId;
    let images = await getCloudImagesData(this.$['APP/collectionIndex'], (text) => this.$.message = text);
    if (requestId !== this.#dataRequestId) {
      return;
    }
    this.#isLoaded = true;
    this.#showImages(images);
  }

  /** @param {Object<string, CloudImageDescriptor>} images */
  #showImages(images) {
    let { imgPaths, openedId, tasks } = this.$;
    this.#newPaths = new Set(getNewPaths(images, tasks));
    this.$.folderTree = getFolderTree(withNewImages(images, tasks), getSrcFolder(this.#cfg));
    this.$.images = images;
    this.#updateGrid();
    let selection = this.$.selection.filter((key) => Object.hasOwn(images, key));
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

  #getGridItems() {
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

  /** @param {import('../../getGridItems.js').GridItem[]} gridItems */
  #showGridItems(gridItems) {
    let size = gridItems.reduce((sum, { content, newPaths }) => sum + content.length + newPaths.length, 0);
    let isFiltered = Boolean(this.$.query || this.$.filterTags.length || this.$.withoutDescription);
    this.$.isFiltered = isFiltered;
    this.$.itemsInfo = `${size} ${size === 1 ? 'image' : 'images'}${isFiltered ? ' found' : ''}`;
    this.$.hasItems = size > 0;
    this.$.emptyTitle = isFiltered ? 'Nothing found' : 'No images yet';
    this.$.emptyText = isFiltered ? this.$.folder : `Drop images here, press Upload, or put files into ${this.$.folder}`;
    this.$.gridItems = gridItems;
    this.$.imgPaths = gridItems.filter(({ isFolder, content }) => !isFolder && content.length).map(({ id }) => id);
  }

  #updateGrid() {
    if (this.#isLoaded) {
      this.#showGridItems(this.#getGridItems());
    }
  }

  renderCallback() {
    this.sub('currentId', (id) => {
      let item = this.$.imsRenderData[id];
      this.$.current = item ? {
        ...item,
        _KEY_: id,
      } : null;
    });

    this.sub('APP/uiCtx', () => {
      this.#resetSelection();
      this.$.itemsInfo = '';
      this.#loadData();
    });

    this.sub('APP/collectionIndex', () => {
      this.#isLoaded = false;
      // The other components must not look for the old images in the new collection
      this.$.gridItems = [];
      this.$.imgPaths = [];
      this.$.images = {};
      this.#showActivity();
      this.#resetSelection();
      this.#resetFilter();
      this.$.folder = getSrcFolder(this.#cfg);
      this.#loadData();
    }, false);

    ['folder', 'query', 'filterTags', 'withoutDescription'].forEach((name) => {
      this.sub(name, () => {
        this.#resetSelection();
        this.#updateGrid();
      }, false);
    });

    ['sortBy', 'isSortReversed'].forEach((name) => {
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
      if (this.$['APP/uiCtx'] === 'ims') {
        this.loadImsData();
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

  async loadImsData() {
    let data = await getImsData(this.$['APP/collectionIndex']);
    let renderData = {};
    for (let hash in data) {
      renderData[hash] = {
        imsData: data[hash],
      };
    }
    this.$.imsRenderData = renderData;
    let size = Object.keys(renderData).length;
    this.$.hasImsItems = size > 0;
    this.$.itemsInfo = `${size} ${size === 1 ? 'widget' : 'widgets'}`;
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

