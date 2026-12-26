import Symbiote from '@symbiotejs/symbiote';
import { dataToImage } from 'immersive-media-spots/lib/dataToImage.js';
import { CFG, configs } from '../../../node/CFG.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getDataUrl, getWidgetCode } from '../../../iso/getWidgetCode.js';
import { getCommonWidgetFacts, getWidgetFacts, getWidgetListFacts } from '../../getWidgetFacts.js';
import { initBlocks } from '../../initBlocks.js';
import { getWidgetPictures } from '../../widgetImages.js';
import { getWidgetName } from '../../widgetItems.js';
import { getWidgetType } from '../../widgetTypes.js';
import { WsClient } from '../../WsClient.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import '../cit-facts/cit-facts.js';
import '../cit-json/cit-json.js';
import '../cit-widget-settings/cit-widget-settings.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const MAX_THUMBS = 10;

/** Details of the selected widgets, or settings of the opened widget */
export class WidgetPanel extends Symbiote {

  /** Path that is typed for the data image */
  #imagePath = '';

  init$ = {
    isList: true,
    caption: '',
    subject: '',
    /** @type {string[]} */
    pictures: [],
    pictureSize: PREVIEW_SIZE,
    hasPicture: false,
    /** @type {{ content: string[], size: number }[]} */
    thumbs: [],
    hasThumbs: false,
    /** @type {import('../../getFacts.js').Fact[]} */
    facts: [],
    canOpen: false,
    canMakeStory: false,
    canDelete: false,

    hasData: false,
    embedCode: '',
    canCopyCode: false,
    dataImage: '',
    imagePath: '',

    onOpen: () => {
      this.$['^onSelectionOpen']();
    },

    onViewerToggle: (e) => {
      this.$['^isCommonViewer'] = e.target.checked;
    },

    onCodeCopy: async () => {
      await navigator.clipboard.writeText(this.$.embedCode);
      this.$['^message'] = 'Embed code copied to clipboard.';
    },

    onJsonChange: (/** @type {any} */ data) => {
      if (typeof data.imsType === 'string') {
        this.$['^onWidgetChange'](data, 'json');
      } else {
        this.$['^onWidgetError']('"imsType" is required');
      }
    },

    onJsonCopy: async () => {
      await navigator.clipboard.writeText(this.#json);
      this.$['^message'] = 'Widget data copied to clipboard.';
    },

    onFileSave: () => {
      let { data, hash } = this.#shown;
      let url = URL.createObjectURL(new Blob([this.#json], {
        type: 'application/json',
      }));
      let link = document.createElement('a');
      link.href = url;
      link.download = `${data.imsType}_${hash.slice(0, 5)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    },

    onImagePathInput: (e) => {
      this.#imagePath = e.target.value;
      this.$.imagePath = e.target.value;
    },

    onImagePublish: async () => {
      this.$['^message'] = 'Publishing to CDN...';
      await WsClient.send({
        cmd: 'PUB_DATA_IMG',
        data: {
          localPath: this.$.imagePath,
          imgData: this.$.dataImage,
          collectionIndex: this.$['APP/collectionIndex'],
        },
      });
    },
  };

  constructor() {
    super();
    this.setAttribute('ui-ctx', 'ims');
  }

  get #cfg() {
    return configs[this.$['APP/collectionIndex']] || CFG;
  }

  /** @returns {Record<string, WidgetFile>} */
  get #widgets() {
    return this.$['^widgets'];
  }

  /** @returns {string[]} */
  get #selection() {
    return this.$['^selection'].filter((hash) => Object.hasOwn(this.#widgets, hash));
  }

  /** The opened widget, or the only selected one */
  get #shown() {
    if (this.$['^isWidgetOpen']) {
      return {
        hash: this.$['^widgetHash'],
        /** @type {WidgetData} */
        data: this.$['^widget'],
      };
    }
    let [hash, ...others] = this.#selection;
    return {
      hash,
      data: others.length ? undefined : this.#widgets[hash]?.data,
    };
  }

  get #json() {
    return JSON.stringify(this.#shown.data, undefined, 2);
  }

  #updateSummary() {
    let files = this.#selection.map((hash) => this.#widgets[hash]);
    let [hash] = this.#selection;
    let pathsById = this.$['^pathsById'];
    let srcFolder = getSrcFolder(this.#cfg);
    let isOne = files.length === 1;

    this.$.isList = !this.$['^isWidgetOpen'];
    this.$.caption = files.length ? 'Selected' : 'Widgets';
    this.$.pictures = isOne && files[0].data ? getWidgetPictures(files[0].data, pathsById) : [];
    this.$.hasPicture = this.$.pictures.length > 0;
    this.$.canOpen = isOne && Boolean(files[0].data);
    this.$.canMakeStory = files.some(({ data }) => data);
    this.$.canDelete = files.length > 0;
    this.$.hasThumbs = files.length > 1;
    this.$.thumbs = files.length > 1 ? files.slice(0, MAX_THUMBS).map(({ data }) => ({
      content: data ? getWidgetPictures(data, pathsById).slice(0, 1) : [],
      size: 60,
    })) : [];

    if (isOne) {
      this.$.subject = files[0].data ? getWidgetName(files[0].data, pathsById, srcFolder) : hash;
      this.$.facts = getWidgetFacts(hash, files[0], pathsById, srcFolder);
    } else {
      this.$.subject = files.length ? `${files.length} widgets` : '';
      this.$.facts = files.length ? getCommonWidgetFacts(files) : getWidgetListFacts(Object.values(this.#widgets));
    }
  }

  #updateCode() {
    let { data, hash } = this.#shown;
    this.$.hasData = Boolean(data);
    if (!data) {
      return;
    }
    let { imsUrlTemplate } = this.#cfg;
    let tag = this.$['^isCommonViewer'] ? 'ims-viewer' : `ims-${data.imsType}`;
    this.$.embedCode = getWidgetCode(tag, hash, getDataUrl(data), imsUrlTemplate);
    // Without the public address the code has all data of the widget
    this.$.canCopyCode = !imsUrlTemplate || Object.hasOwn(this.#widgets, hash);
  }

  async #updateImage() {
    let { data, hash } = this.#shown;
    if (this.$.isList || !data || !hash || !this.ref.imageBlock.open) {
      return;
    }
    let date = new Date().toISOString().split('T')[0];
    this.$.imagePath = this.#imagePath
      || `${getSrcFolder(this.#cfg)}ims-data-images/${data.imsType}_v${data.version}/${date}_${hash.slice(0, 5)}.png`;
    let image = await dataToImage(data);
    if (data === this.#shown.data) {
      this.$.dataImage = image;
    }
  }

  #update = () => {
    this.#updateSummary();
    this.#updateCode();
    this.#updateImage();
  };

  renderCallback() {
    initBlocks(this);
    this.ref.imageBlock.addEventListener('toggle', this.#update);

    this.sub('^isWidgetOpen', () => {
      this.#imagePath = '';
    });
    ['^selection', '^widgets', '^pathsById', '^isWidgetOpen', '^widgetHash', '^isCommonViewer'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.sub('^isCommonViewer', (isCommonViewer) => {
      this.ref.viewerSwitch.checked = isCommonViewer;
    });
    this.#update();
  }
}

WidgetPanel.rootStyles = styles;
WidgetPanel.template = template;

WidgetPanel.reg('cit-widget-panel');
