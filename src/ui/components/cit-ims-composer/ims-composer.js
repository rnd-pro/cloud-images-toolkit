import Symbiote from '@symbiotejs/symbiote';
import { IMS_COMPOSER_CSS } from './css.js';
import { IMS_COMPOSER_TPL } from './tpl.js';
import { CFG, configs } from '../../../node/CFG.js';
export { ImsViewer } from 'immersive-media-spots/wgt/viewer/index.js';
import { VERSION } from 'immersive-media-spots/lib/version.js';
import { dataToImage } from 'immersive-media-spots/lib/dataToImage.js';
import { createWidgetData } from '../../../iso/createWidgetData.js';
import { getDataUrl, getWidgetCode } from '../../../iso/getWidgetCode.js';
import { sortBySubNumber } from '../../../iso/sortBySubNumber.js';
// import imageToData from 'immersive-media-spots/lib/imageToData.js';
import { getHash } from 'jsda-kit/iso/getHash.js';
import { WsClient } from '../../WsClient.js';
import { getCloudImagesData } from '../../getCloudImagesData.js';

export class ImsComposer extends Symbiote {

  #jsonEditTimeout;

  /** @type {string} */
  #publicWidgetUrl;

  get srcData() {
    return JSON.parse(this.ref.jsonEditor.textContent);
  }

  open(srcData) {
    this.$['^imsComposerActive'] = true;
    this.$['^currentImsType'] = null;
    this.$.srcData = JSON.stringify(srcData, undefined, 2);
    this.$.imsData = srcData;
    this.#applyData(srcData);
  }

  init$ = {
    srcData: '',
    imsData: null,
    imsDataUrl: '',
    htmlCode: '',
    useCommonViewer: false,
    jsonError: false,
    dataImageSrc: '',
    srcDataImageLocalPath: '',
    savedHashes: [],
    currentHash: '',
    ableToSave: false,
    imsType: 'viewer',

    onCommonViewerToggle: (e) => {
      this.$.useCommonViewer = !this.$.useCommonViewer;
      this.$.htmlCode = this.htmlEmbedCode;
    },

    close: () => {
      this.$['^imsComposerActive'] = false;
    },

    onJsonEdit: () => {
      if (this.#jsonEditTimeout) {
        window.clearTimeout(this.#jsonEditTimeout);
      }
      this.#jsonEditTimeout = window.setTimeout(() => {
        try {
          this.$.jsonError = false;
          this.#applyData(this.srcData);
        } catch(e) {
          this.$.jsonError = true;
        }
      }, 400);
    },

    onObjectUiChange: (e) => {
      if (this.cfgChangeTimeout) {
        clearTimeout(this.cfgChangeTimeout);
      }
      this.cfgChangeTimeout = setTimeout(() => {
        let objUi = this.ref.object_editor;
        if (objUi.value) {
          this.$.imsData = objUi.value;
          this.$.srcData = JSON.stringify(objUi.value, undefined, 2);
          this.#applyData(objUi.value);
        }
      }, 1200);
    },

    onSrcDataCopy: async () => {
      if (this.$.jsonError) {
        this.$['^message'] = 'Source data object error occurred... Please, fix it before.';
      } else {
        await navigator.clipboard.writeText(this.ref.jsonEditor.textContent);
        this.$['^message'] = 'Source data object is copied to clipboard...';
      }
    },

    onSaveDataLocally: async () => {
      this.$.savedHashes = [...this.$.savedHashes, this.$.currentHash];
      this.$.ableToSave = false;
      await WsClient.send({
        cmd: 'SAVE_IMS',
        data: {
          hash: this.$.currentHash,
          srcData: this.srcData,
          collectionIndex: this.$['APP/collectionIndex'],
        },
      });
      this.$['^message'] = 'Saving...';
      window.setTimeout(() => {
        this.$['^loadImsData']();
      }, 200);
    },

    onSaveFile: () => {
      if (this.$.jsonError) {
        this.$['^message'] = 'Source data object error occurred... Please, fix it before.';
        return;
      }
      let text = this.ref.jsonEditor.textContent;
      let blob = new Blob([text], { type: 'application/json' });
      let url = URL.createObjectURL(blob);
      let a = document.createElement('a');
      a.href = url;
      a.download = `${this.$.imsType}_${this.$.currentHash.slice(0, 5)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },

    onSrcDataImageLocalPathInput: (e) => {
      this.$.srcDataImageLocalPath = e.target.value;
      this.$.ableToSave = true;
    },

    onDataImagePublish: async () => {
      this.$.savedHashes = [...this.$.savedHashes, this.$.currentHash];
      this.$.ableToSave = false;
      await WsClient.send({
        cmd: 'PUB_DATA_IMG',
        data: {
          localPath: this.$.srcDataImageLocalPath,
          imgData: this.$.dataImageSrc,
          collectionIndex: this.$['APP/collectionIndex'],
        },
      });
      this.$['^message'] = 'Publishing to CDN...';
      this.$.ableToSave = false;
    },

    onEmbedCodeCopy: async () => {
      await navigator.clipboard.writeText(this.$.htmlCode);
      this.$['^message'] = 'IMS embed code is copied to clipboard...';
    },

  }

  get htmlEmbedCode() {
    let activeCfg = configs[this.$['APP/collectionIndex']] || CFG;
    let tag = this.$.useCommonViewer ? 'ims-viewer' : `ims-${this.$.imsType}`;
    return getWidgetCode(tag, this.$.currentHash, this.$.imsDataUrl, activeCfg.imsUrlTemplate);
  }

  async #applyData(srcData) {
    let srcDataString = JSON.stringify(srcData);
    this.#publicWidgetUrl ??= this.ref.viewer.$.urlTpl;
    // Other versions come from the CDN, so the preview looks the same as the published page
    this.ref.viewer.$.urlTpl = srcData.version === VERSION ? '/assets/ims/{{imsType}}.js' : this.#publicWidgetUrl;
    this.$.imsDataUrl = getDataUrl(srcData);
    this.$.dataImageSrc = await dataToImage(srcData);
    this.$.imsType = srcData.imsType;
    this.$.currentHash = await getHash(srcDataString);
    this.$.htmlCode = this.htmlEmbedCode;
    this.$.ableToSave = !this.$.savedHashes.includes(this.$.currentHash);
    let activeCfg = configs[this.$['APP/collectionIndex']] || CFG;
    if (!this.$.srcDataImageLocalPath || this.$.ableToSave) {
      this.$.srcDataImageLocalPath = `${activeCfg.imgSrcFolder}ims-data-images/${srcData.imsType}_v${srcData.version}/${(new Date()).toISOString().split('T')[0] + '_' + this.$.currentHash.slice(0, 5)}.png`;
    }
  }

  renderCallback() {
    this.sub('^imsComposerActive', (val) => {
      if (val) {
        this.setAttribute('active', '');
      } else {
        this.removeAttribute('active');
      }
    });

    this.sub('^currentImsType', async (/** @type {String} */ val) => {
      if (!val) return;

      let selection = [...sortBySubNumber(this.$['^selection'])];

      let collectionIndex = this.$['APP/collectionIndex'];
      let images = await getCloudImagesData(collectionIndex);
      let cdnIds = selection.map((imgPath) => images[imgPath]?.cdnId).filter(Boolean);
      let srcData = createWidgetData(val, configs[collectionIndex] || CFG, cdnIds);

      this.$.imsData = srcData;
      this.$.srcData = JSON.stringify(srcData, undefined, 2);
      this.#applyData(srcData);
    });
  }
}

ImsComposer.rootStyles = IMS_COMPOSER_CSS;
ImsComposer.template = IMS_COMPOSER_TPL;

ImsComposer.reg('cit-ims-composer');