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
import { getFilesAndFolders } from '../../getFilesAndFolders.js';
import { getFolderTree } from '../../getFolderTree.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';
import { getImsData } from '../../getImsData.js';
import { uploadFiles } from '../../uploadFiles.js';


/**
 * 
 * @param {Array} arr 
 * @returns 
 */
function s(arr) {
  return arr.length > 1 ? 's' : '';
}

class CitUi extends Symbiote {

  /** @type {number} */
  #filterTimeout;

  /** @type {Object<string, CloudImageDescriptor>} */
  #cloudImagesData = {};

  /** Only the last requested data is shown */
  #dataRequestId = 0;

  init$ = {
    filesRenderData: {},
    foldersRenderData: {},
    imsRenderData: {},
    isLoading: false,
    hasItems: true,
    hasImsItems: false,
    selection: [],
    selectionSize: 0,
    hasSelection: false,
    itemsInfo: '',
    current: null,
    embedCode: '...',
    filterSubstr: '',
    tagFilterSubstr: '',
    message: '',
    altDescription: '',
    tagsString: '',
    imsComposerActive: false,
    currentImsType: '',
    folderHistory: [],
    historyBackAvailable: false,
    folderTree: null,
    isTreeFolded: false,
    wsStatus: 'connecting',
    wsStatusIcon: 'sync',
    wsStatusColor: 'var(--color-4)',
    multiMode: configs.length > 1,
    
    onFilter: (e) => {
      if (this.#filterTimeout) {  
        clearTimeout(this.#filterTimeout);
      }
      this.#filterTimeout = window.setTimeout(() => {
        if (e.target.value.length === 1) {
          return;
        }
        this.$.filterSubstr = e.target.value.trim();
      }, 400);
    },

    onTagFilter: (e) => {
      if (this.#filterTimeout) {  
        clearTimeout(this.#filterTimeout);
      }
      this.#filterTimeout = window.setTimeout(() => {
        this.$.tagFilterSubstr = e.target.value.trim();
      }, 400);
    },

    selectAll: () => {
      let selection = Object.keys(this.$.filesRenderData);
      Object.values(this.$.foldersRenderData).forEach((folder) => {
        selection = [...selection, ...folder.content];
      });
      this.$.selection = selection;
    },

    deselectAll: () => {
      this.$.selection = [];
    },

    copySelectionJson: async () => {
      let selection = sortBySubNumber(this.$.selection).map((path) => {
        return this.#cloudImagesData[path].cdnId;
      });
      await navigator.clipboard.writeText(JSON.stringify(selection, undefined, 2));
      this.$.message = `Selection of ${this.$.selection.length} image${s(this.$.selection)} is copied to clipboard in JSON format`;
    },

    sortSelectionByNumber: () => {
      let sel = [...this.$.selection];
      sel = sortBySubNumber(sel);
      this.$.selection = sel;
      this.$.message = 'Selection sorted logically by number';
    },

    sortSelectionByAlpha: () => {
      let sel = [...this.$.selection];
      sel.sort((a, b) => a.localeCompare(b));
      this.$.selection = sel;
      this.$.message = 'Selection sorted alphabetically';
    },

    scrollToCurrent: () => {
      if (this.$.current) {
        this.$.current.scrollIntoView({behavior: 'smooth'});
      }
    },

    scrollTop: () => {
      this.ref.viewport.scrollTop = 0;
    },

    scrollBottom: () => {
      this.ref.viewport.scrollTop = this.ref.viewport.scrollHeight;
    },

    clearCurrent: () => {
      this.$.current.removeAttribute('current');
      this.$.current = null;
    },

    onInvertBg: () => {
      this.classList.toggle('inverted');
    },

    onVariantClick: (e) => {
      let variant = e.target.getAttribute('variant');
      if (variant) {
        window.open(getImgUrl(this.#cfg, this.$.current.$.cdnId, variant), '_blank');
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
        let imsData = this.$.current.$.imsData;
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

    reloadData: async () => {
      this.$.folderHistory = [];
      this.$.filterSubstr = '';
      if (this.$['APP/uiCtx'] === 'ims') {
        this.loadImsData();
      }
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
          this.#cloudImagesData[key].alt = alt;
          partialUpdate.alt = alt;
        }
        if (tags !== undefined) {
          this.#cloudImagesData[key].tags = tags;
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
        this.notify('filesRenderData');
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
      this.$.folderHistory = path.split('/').filter(Boolean);
      this.$.filterSubstr = this.#folderPath;
      this.$.scrollTop();
    },

    onHistoryBack: () => {
      this.$.onFolderOpen(this.$.folderHistory.slice(0, -1).join('/'));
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

  get #folderPath() {
    return this.$.folderHistory.length ? this.$.folderHistory.join('/') + '/' : '';
  }

  #updateEmbedCode() {
    let image = this.#cloudImagesData[this.$.current?.$._KEY_];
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
    // A path typed by hand opens a new folder, any other filter is only a search pattern
    let folder = this.$.filterSubstr.endsWith('/') ? this.$.filterSubstr : this.#folderPath;
    uploadFiles(files, getSrcFolder(this.#cfg) + folder, this.$['APP/collectionIndex']);
  }

  renderCallback() {
    this.sub('current', (val) => {
      if (!val) {
        return;
      }
      this.#updateEmbedCode();
    });

    this.sub('APP/uiCtx', (val) => {
      this.$.selection = [];
      this.$.current = null;
      this.$.itemsInfo = '';
      if (val === 'ims') {
        this.loadImsData();
      } else if (val === 'images') {
        applyFilters();
      }
    }, false);
    
    const applyFilters = async () => {
      let requestId = ++this.#dataRequestId;
      let srcFolder = getSrcFolder(this.#cfg);
      let cloudImagesData = await getCloudImagesData(this.$['APP/collectionIndex'], (text) => this.$.message = text);
      if (requestId !== this.#dataRequestId) {
        return;
      }
      this.#cloudImagesData = cloudImagesData;
      let filter = this.$.filterSubstr;
      let rData = getFilesAndFolders(cloudImagesData, srcFolder, filter, this.$.tagFilterSubstr, filter === this.#folderPath);
      this.$.filesRenderData = rData.files;
      this.$.foldersRenderData = rData.folders;
      this.$.hasItems = Object.keys(rData.files).length > 0 || Object.keys(rData.folders).length > 0;
      this.$.selection = [];
      this.$.current = null;
      let totalFoldersContentSize = Object.keys(rData.folders).reduce((acc, folder) => {  
        return acc + Object.keys(rData.folders[folder].content).length;
      }, 0);
      let size = Object.keys(rData.files).length + totalFoldersContentSize;
      this.$.itemsInfo = `${size} ${size === 1 ? 'image' : 'images'}`;
      this.$.folderTree = getFolderTree(cloudImagesData, srcFolder);
    };
    
    this.sub('filterSubstr', applyFilters);
    this.sub('tagFilterSubstr', applyFilters, false);
    this.sub('APP/collectionIndex', () => {
      // Folders of the previous collection do not exist in this one
      this.$.folderHistory = [];
      this.$.filterSubstr = '';
      if (this.$['APP/uiCtx'] === 'ims') {
        this.loadImsData();
      }
    }, false);
    this.sub('selection', (val) => {
      this.$.selectionSize = val.length;
      this.$.hasSelection = val.length > 0;
    });
    this.sub('folderHistory', (val) => {
      this.$.historyBackAvailable = !!val.length;
    });

    WsClient.onUpdateIms(() => {
      if (this.$['APP/uiCtx'] === 'ims') {
        this.loadImsData();
      }
    });

    WsClient.onUpdate(async () => {
      this.$.isLoading = false;
      this.$.message = `Update processed.`;
      if (this.$['APP/uiCtx'] === 'images') {
        let selection = this.$.selection;
        await applyFilters();
        this.$.selection = selection.filter((key) => Object.hasOwn(this.#cloudImagesData, key));
      } else if (this.$['APP/uiCtx'] === 'ims') {
        this.loadImsData();
      }
    });

    WsClient.onText((text) => {
      this.$.message = text;
    });

    WsClient.onStatus((status) => {
      this.$.wsStatus = status;
      if (status === 'connected') {
        this.$.wsStatusIcon = 'wifi';
        this.$.wsStatusColor = '#0f0';
      } else if (status === 'disconnected') {
        this.$.isLoading = false;
        this.$.wsStatusIcon = 'wifi_off';
        this.$.wsStatusColor = '#f00';
      } else {
        this.$.wsStatusIcon = 'sync';
        this.$.wsStatusColor = 'var(--color-4)';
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

      if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.$.selectAll();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.$.deselectAll();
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

