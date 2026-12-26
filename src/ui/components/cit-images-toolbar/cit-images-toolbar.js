import Symbiote from '@symbiotejs/symbiote';
import { CFG, configs } from '../../../node/CFG.js';
import { getImgCode } from '../../../iso/getImgCode.js';
import { getImgUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getCommonFacts, getFolderFacts, getImageFacts } from '../../getFacts.js';
import { withNewImages } from '../../newImages.js';
import '../cit-facts/cit-facts.js';
import '../cit-image-meta/cit-image-meta.js';
import '../cit-navigator/cit-navigator.js';
import '../cit-preview/cit-preview.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const MAX_THUMBS = 10;

/** Details of the selected images, or of the opened folder if nothing is selected */
export class CitImagesToolbar extends Symbiote {

  init$ = {
    hasSelection: false,
    isOne: false,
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
    embedCode: '',
    variantButtons: '',

    onBlockToggle: () => {
      this.$['^foldedBlocks'] = this.#blocks.filter((el) => !el.open).map((el) => el.getAttribute('block'));
    },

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

  get #blocks() {
    return /** @type {HTMLDetailsElement[]} */ ([...this.querySelectorAll('[block]')]);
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

    this.$.caption = 'Selected';
    if (!size) {
      this.#showFolder();
    } else if (size === 1) {
      this.#showImage(selection[0]);
    } else {
      this.#showImages(selection, folders.length);
    }
    this.$.hasSelection = size > 0;
    this.$.isOne = size === 1;
    this.$.canOpen = size === 1 && !this.$['^openedId'];
    this.$.hasPreview = isOneItem && size > 0;
    this.$.previewContent = isOneItem ? selection : [];
    this.$.hasThumbs = !isOneItem && size > 0;
    this.$.thumbs = isOneItem ? [] : selection.slice(0, MAX_THUMBS).map((imgPath) => ({
      content: [imgPath],
      size: 60,
    }));
  };

  renderCallback() {
    this.#blocks.forEach((el) => {
      el.open = !this.$['^foldedBlocks'].includes(el.getAttribute('block'));
    });

    this.sub('APP/collectionIndex', () => {
      this.$.variantButtons = this.#cfg.variants.map((v) => `<button variant="${v}">${v}</button>`).join('');
    });

    // The selection is reset together with the opened folder
    this.sub('^selection', this.#update);
    this.sub('^images', this.#update, false);
    this.sub('^openedId', this.#update, false);
  }
}

CitImagesToolbar.rootStyles = styles;
CitImagesToolbar.template = template;

CitImagesToolbar.reg('cit-images-toolbar');
