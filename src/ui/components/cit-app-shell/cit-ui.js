import Symbiote from '@symbiotejs/symbiote';
export { default as AppData } from '../../data/AppData.js';

import '../exports.js';

import { TOKENS_CSS } from '../../styles/tokens.js';
import { CONTROLS_CSS } from '../../styles/controls.js';
import { CIT_UI_CSS } from './css.js';
import { CIT_UI_TPL } from './tpl.js';

import { getImgCode } from '../../../iso/getImgCode.js';
import { CFG, configs } from '../../../node/CFG.js';
import { getImgUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { WsClient } from '../../WsClient.js';
import { sortBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getGridItems } from '../../getGridItems.js';
import { getFolderTree } from '../../getFolderTree.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';
import { getImsData } from '../../getImsData.js';
import { uploadFiles } from '../../uploadFiles.js';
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

  init$ = {
    ...readViewSettings(),
    /** @type {Object<string, CloudImageDescriptor>} */
    images: {},
    /** @type {import('../../getGridItems.js').GridItem[]} */
    gridItems: [],
    folder: getSrcFolder(CFG),
    query: '',
    /** @type {string[]} */
    filterTags: [],
    withoutDescription: false,
    isFiltered: false,
    emptyTitle: '',
    emptyText: '',
    imsRenderData: {},
    isLoading: false,
    hasItems: true,
    hasImsItems: false,
    selection: [],
    selectionSize: 0,
    hasSelection: false,
    itemsInfo: '',
    currentId: '',
    current: null,
    embedCode: '...',
    message: '',
    altDescription: '',
    tagsString: '',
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

    scrollToCurrent: () => {
      if (this.$['APP/uiCtx'] === 'images') {
        this.ref.grid.scrollToCurrent();
      } else {
        this.querySelector('cit-ims-item[current]')?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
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

    onVariantClick: (e) => {
      let variant = e.target.getAttribute('variant');
      if (variant) {
        window.open(getImgUrl(this.#cfg, this.$.current.cdnId, variant), '_blank');
      }
    },

    loadImsData: () => {
      this.loadImsData();
    },

    onImsDelete: async () => {
      if (window.confirm(`🟡 This will remove selected IMS widgets. Are you sure?`)) {
        this.$.isLoading = true;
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
        this.$.isLoading = true;
        this.$.message = `Removing ${this.$.selection.length} image${this.$.selection.length > 1 ? 's' : ''}...`;
        await WsClient.send({
          cmd: 'REMOVE',
          data: { selection: this.$.selection, collectionIndex: this.$['APP/collectionIndex'] },
        });
      }
    },

    onFetch: async () => {
      this.$.isLoading = true;
      this.$.message = `Fetching remote images...`;
      await WsClient.send({
        cmd: 'FETCH',
        data: { selection: this.$.selection, collectionIndex: this.$['APP/collectionIndex'] },
      });
    },

    reloadData: () => {
      this.#loadData();
    },

    onAltInput: (e) => {
      this.$.altDescription = e.target.value;
    },

    onTagsInput: (e) => {
      this.$.tagsString = e.target.value;
    },

    onMetaSave: async () => {
      this.$.message = `Applying meta data to ${this.$.selection.length} image${this.$.selection.length > 1 ? 's' : ''}...`;
      
      let tags = this.$.tagsString ? this.$.tagsString.split(',').map(t => t.trim()).filter(Boolean) : undefined;
      let alt = this.$.altDescription || undefined;
      
      /** @type {Object<string, Partial<CloudImageDescriptor>>} */
      let update = {};
      this.$.selection.forEach((key) => {
        let partialUpdate = {};
        if (alt !== undefined) {
          this.$.images[key].alt = alt;
          partialUpdate.alt = alt;
        }
        if (tags !== undefined) {
          this.$.images[key].tags = tags;
          partialUpdate.tags = tags;
        }
        if (Object.keys(partialUpdate).length > 0) {
          update[key] = partialUpdate;
        }
      });
      
      if (Object.keys(update).length > 0) {
        await WsClient.send({
          cmd: 'EDIT',
          data: { update, collectionIndex: this.$['APP/collectionIndex'] },
        });
        this.#updateEmbedCode();
      }
    },

    onEmbedCopy: async () => {
      await navigator.clipboard.writeText(this.$.embedCode);
      this.$.message = `Embed code copied to clipboard.`;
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
      this.$.scrollTop();
      this.$.folder = path;
    },

    onFolderUp: () => {
      let { folder } = this.$;
      if (folder !== getSrcFolder(this.#cfg)) {
        this.$.onFolderOpen(folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1));
      }
    },

    onTreeToggle: () => {
      this.$.isTreeFolded = !this.$.isTreeFolded;
    },

    onUploadClick: () => {
      this.ref.fileInput.accept = this.#cfg.imgTypes.map((type) => `.${type}`).join(',');
      this.ref.fileInput.click();
    },

    onFilesDrop: (/** @type {FileList} */ files) => {
      if (this.$['APP/uiCtx'] === 'images') {
        this.#upload(files);
      }
    },

    onFilesChosen: () => {
      this.#upload(this.ref.fileInput.files);
      this.ref.fileInput.value = '';
    },
  }

  get #cfg() {
    return configs[this.$['APP/collectionIndex']] || CFG;
  }

  #updateEmbedCode() {
    let image = this.$.images[this.$.currentId];
    if (!image) {
      return;
    }
    let { imgUrlTemplate, variants, originalUrlTemplate } = this.#cfg;
    this.$.embedCode = getImgCode(image.cdnId, imgUrlTemplate, variants, image.alt, originalUrlTemplate);
  }

  /** @param {FileList} fileList */
  #upload(fileList) {
    let { imgTypes } = this.#cfg;
    let files = [...fileList].filter((file) => imgTypes.includes(file.name.split('.').pop().toLowerCase()));
    if (!files.length) {
      this.$.message = `Supported image types: ${imgTypes.join(', ')}`;
      return;
    }
    this.$.isLoading = true;
    this.$.message = `Uploading ${files.length} image${s(files)}...`;
    uploadFiles(files, this.$.folder, this.$['APP/collectionIndex']);
  }

  #resetFilter() {
    this.$.query = '';
    this.$.filterTags = [];
    this.$.withoutDescription = false;
  }

  #resetSelection() {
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
    this.$.folderTree = getFolderTree(images, getSrcFolder(this.#cfg));
    let gridItems = this.#getGridItems(images);
    // The grid never has items without their images
    this.$.gridItems = [];
    this.$.images = images;
    this.#showGridItems(gridItems);
    this.$.selection = this.$.selection.filter((key) => Object.hasOwn(images, key));
    this.$.currentId = Object.hasOwn(images, this.$.currentId) ? this.$.currentId : '';
  }

  /** @param {Object<string, CloudImageDescriptor>} images */
  #getGridItems(images) {
    let { folder, query, filterTags, withoutDescription, sortBy, isSortReversed } = this.$;
    return getGridItems(images, {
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
    let size = gridItems.reduce((sum, { content }) => sum + content.length, 0);
    let isFiltered = Boolean(this.$.query || this.$.filterTags.length || this.$.withoutDescription);
    this.$.isFiltered = isFiltered;
    this.$.itemsInfo = `${size} ${size === 1 ? 'image' : 'images'}${isFiltered ? ' found' : ''}`;
    this.$.hasItems = size > 0;
    this.$.emptyTitle = isFiltered ? 'Nothing found' : 'No images yet';
    this.$.emptyText = isFiltered ? this.$.folder : `Drop images here, press Upload, or put files into ${this.$.folder}`;
    this.$.gridItems = gridItems;
  }

  #updateGrid() {
    if (this.#isLoaded) {
      this.#showGridItems(this.#getGridItems(this.$.images));
    }
  }

  renderCallback() {
    this.sub('currentId', (id) => {
      let item = this.$.images[id] || this.$.imsRenderData[id];
      this.$.current = item ? {
        ...item,
        _KEY_: id,
      } : null;
      this.#updateEmbedCode();
    });

    this.sub('APP/uiCtx', () => {
      this.#resetSelection();
      this.$.itemsInfo = '';
      this.#loadData();
    });

    this.sub('APP/collectionIndex', () => {
      this.#isLoaded = false;
      this.#resetSelection();
      this.#resetFilter();
      this.$.gridItems = [];
      this.$.images = {};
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
    WsClient.onUpdateIms(() => {
      if (this.$['APP/uiCtx'] === 'ims') {
        this.loadImsData();
      }
    });

    WsClient.onUpdate(() => {
      this.$.isLoading = false;
      this.$.message = `Update processed.`;
      this.#loadData();
    });

    WsClient.onText((text) => {
      this.$.message = text;
    });

    WsClient.onStatus((status) => {
      if (status === 'disconnected') {
        this.$.isLoading = false;
      }
    });

    WsClient.connect().catch(() => {});

    // Handle global keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      // Don't intercept if user is typing in an input or contenteditable
      let target = /** @type {HTMLElement} */ (e.target);
      let tag = target.tagName ? target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || target.isContentEditable) {
        return;
      }
      if (this.$.imsComposerActive || this.$['APP/collectionProfilesActive'] || this.querySelector(':popover-open')) {
        return;
      }

      if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.$.selectAll();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.$.deselectAll();
      } else if (e.key === 'Backspace' && this.$['APP/uiCtx'] === 'images') {
        e.preventDefault();
        this.$.onFolderUp();
      }
    });
  }
  
  async loadImsData() {
    this.$.isLoading = true;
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
    this.$.isLoading = false;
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

