import Symbiote from '@symbiotejs/symbiote';
import { CFG, configs } from '../../../node/CFG.js';
import { getImgCode } from '../../../iso/getImgCode.js';
import { getImgUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getCommonFacts, getFolderFacts, getImageFacts, getReportFacts } from '../../getFacts.js';
import { initBlocks } from '../../initBlocks.js';
import { withNewImages } from '../../newImages.js';
import { getProblemsCount } from '../../problemGroups.js';
import '../cit-edits/cit-edits.js';
import '../cit-facts/cit-facts.js';
import '../cit-image-meta/cit-image-meta.js';
import '../cit-navigator/cit-navigator.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import '../cit-versions/cit-versions.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const MAX_THUMBS = 10;

/** Details of the selected images, or of the opened folder if nothing is selected */
export class CitImagesToolbar extends Symbiote {

  init$ = {
    hasSelection: false,
    isOne: false,
    versionCount: 0,
    canCheck: false,
    caption: '',
    subject: '',
    /** @type {string[]} */
    previewContent: [],
    hasPreview: false,
    canOpen: false,
    /** @type {{ content: string[], size: number }[]} */
    thumbs: [],
    hasThumbs: false,
    /** @type {import('../../getFacts.js').Fact[]} */
    facts: [],
    hasFacts: false,
    embedCode: '',
    variantButtons: '',

    onPreviewClick: () => {
      if (this.$.canOpen) {
        this.$['^onSelectionOpen']();
      }
    },

    onVariantClick: (e) => {
      let variant = e.target.getAttribute('variant');
      if (variant) {
        window.open(getImgUrl(this.#cfg, this.$['^images'][this.#selection[0]].cdnId, variant), '_blank');
      }
    },

    onWidgetTypeClick: (e) => {
      let type = e.target.closest('button')?.getAttribute('type');
      if (type) {
        this.$['^onWidgetCreate'](type);
      }
    },

    onEmbedCopy: async () => {
      await navigator.clipboard.writeText(this.$.embedCode);
      this.$['^message'] = 'Embed code copied to clipboard.';
    },
  };

  constructor() {
    super();
    this.setAttribute('ui-ctx', 'images');
  }

  get #cfg() {
    return configs[this.$['APP/collectionIndex']] || CFG;
  }

  /** @returns {string[]} */
  get #selection() {
    return this.$['^selection'].filter((imgPath) => Object.hasOwn(this.$['^images'], imgPath));
  }

  #showFolder() {
    let folder = this.$['^folder'];
    this.$.caption = 'Folder';
    this.$.subject = folder.split('/').at(-2);
    this.$.facts = getFolderFacts(withNewImages(this.$['^images'], this.$['^tasks']), folder);
  }

  #showReport() {
    let report = this.$['^report'];
    this.$.caption = 'Problems';
    this.$.subject = report ? String(getProblemsCount(report)) : '';
    this.$.facts = report ? getReportFacts(report) : [];
  }

  /** @param {string} imgPath */
  #showImage(imgPath) {
    let image = this.$['^images'][imgPath];
    let { imgUrlTemplate, variants, originalUrlTemplate } = this.#cfg;
    this.$.subject = imgPath.split('/').pop();
    this.$.facts = getImageFacts(imgPath, image, getSrcFolder(this.#cfg));
    this.$.embedCode = getImgCode(image.cdnId, imgUrlTemplate, variants, image.alt, originalUrlTemplate);
  }

  /**
   * @param {string[]} selection
   * @param {number} folderCount
   */
  #showImages(selection, folderCount) {
    let folders = folderCount ? `${folderCount} ${folderCount === 1 ? 'folder' : 'folders'}, ` : '';
    this.$.subject = `${folders}${selection.length} images`;
    this.$.facts = getCommonFacts(selection.map((imgPath) => this.$['^images'][imgPath]));
  }

  #update = () => {
    let selection = this.#selection;
    let size = selection.length;
    let selected = new Set(selection);
    let folders = this.$['^gridItems'].filter(({ isFolder, content }) => {
      return isFolder && content.length && content.every((imgPath) => selected.has(imgPath));
    });
    let isOneItem = size === 1 || folders[0]?.content.length === size;

    let oldCount = size === 1 && this.$['^images'][selection[0]].oldVersions?.length || 0;
    let isReport = !size && this.$['^isProblemsOpen'];
    let versionId = this.$['^versionId'];
    let isOldShown = versionId && !this.$['^openedId'];

    this.$.caption = 'Selected';
    if (isReport) {
      this.#showReport();
    } else if (!size) {
      this.#showFolder();
    } else if (size === 1) {
      this.#showImage(selection[0]);
    } else {
      this.#showImages(selection, folders.length);
    }
    this.$.hasSelection = size > 0;
    this.$.isOne = size === 1;
    this.$.hasFacts = this.$.facts.length > 0;
    this.$.versionCount = oldCount && oldCount + 1;
    this.$.canCheck = isReport && Boolean(this.$['^report']) && !this.$['^checkProgress'];
    this.$.canOpen = size === 1 && !this.$['^openedId'];
    this.$.hasPreview = isOneItem && size > 0;
    this.$.previewContent = isOldShown ? [this.$['^getVersionPreview'](versionId, PREVIEW_SIZE)] : isOneItem ? selection : [];
    this.$.hasThumbs = !isOneItem && size > 0;
    this.$.thumbs = isOneItem ? [] : selection.slice(0, MAX_THUMBS).map((imgPath) => ({
      content: [imgPath],
      size: 60,
    }));
  };

  renderCallback() {
    initBlocks(this);

    this.sub('APP/collectionIndex', () => {
      this.$.variantButtons = this.#cfg.variants.map((v) => `<button variant="${v}">${v}</button>`).join('');
    });

    // The selection is reset together with the opened folder
    this.sub('^selection', this.#update);
    ['^images', '^openedId', '^versionId', '^isProblemsOpen', '^report', '^checkProgress'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
  }
}

CitImagesToolbar.rootStyles = styles;
CitImagesToolbar.template = template;

CitImagesToolbar.reg('cit-images-toolbar');
