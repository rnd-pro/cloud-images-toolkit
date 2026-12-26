import Symbiote from '@symbiotejs/symbiote';
import { configs } from '../../../node/CFG.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getGridItems } from '../../getGridItems.js';
import { runShortcut } from '../../shortcuts.js';
import '../cit-image-grid/cit-image-grid.js';
import '../cit-view-bar/cit-view-bar.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** @type {import('../../shortcuts.js').Shortcuts} */
const KEYS = {
  Backspace: (state) => state.onFolderUp(),
  Enter: (state) => state.onAddClick(),
  'Mod+a': (state) => state.selectAll(),
};

/** The same folder view as in Images, for adding images to a widget. It has its own folder, search and selection */
export class ImagePicker extends Symbiote {

  #isOpen = false;

  init$ = {
    name: '',
    addText: '',
    hasSelection: false,
    hasItems: true,

    folder: '',
    query: '',
    /** @type {string[]} */
    filterTags: [],
    withoutDescription: false,
    openedId: '',
    /** @type {import('../../getGridItems.js').GridItem[]} */
    gridItems: [],
    /** @type {string[]} */
    selection: [],

    onFolderOpen: (/** @type {string} */ path) => {
      this.$.folder = path;
    },

    onFolderUp: () => {
      let { folder } = this.$;
      if (folder !== this.#srcFolder) {
        this.$.folder = folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1);
      }
    },

    onItemOpen: (/** @type {import('../../getGridItems.js').GridItem} */ { id, isFolder, content }) => {
      if (isFolder) {
        this.$.folder = id;
      } else {
        this.#add(content);
      }
    },

    selectAll: () => {
      this.$.selection = this.$.gridItems.flatMap(({ content }) => content);
    },

    onAddClick: () => {
      // As they are in the grid, not in the order of clicks
      let selected = new Set(this.$.selection);
      if (!selected.size) {
        return;
      }
      this.#add(this.$.gridItems.flatMap(({ content }) => content).filter((imgPath) => selected.has(imgPath)));
    },

    onKey: (/** @type {KeyboardEvent} */ e) => {
      runShortcut(e, this.$, KEYS);
    },

    onCancel: () => {
      this.ref.dialog.close();
    },

    onClose: () => {
      this.#isOpen = this.ref.dialog.open;
    },
  };

  get #srcFolder() {
    return getSrcFolder(configs[this.$['APP/collectionIndex']]);
  }

  /** @param {string[]} imgPaths */
  #add(imgPaths) {
    this.ref.dialog.close();
    this.$['^onWidgetImagesAdd'](imgPaths);
  }

  #update = () => {
    if (!this.#isOpen) {
      return;
    }
    let { folder, query, filterTags, withoutDescription } = this.$;
    this.$.gridItems = getGridItems(this.$['^images'], {
      srcFolder: this.#srcFolder,
      folder,
      query,
      tags: filterTags,
      withoutDescription,
      sortBy: this.$['^sortBy'],
      isSortReversed: this.$['^isSortReversed'],
    });
    this.$.hasItems = this.$.gridItems.length > 0;
  };

  /**
   * @param {string} name - of the widget
   * @param {string} folder
   */
  open(name, folder) {
    this.#isOpen = true;
    this.$.name = name;
    this.$.query = '';
    this.$.filterTags = [];
    this.$.withoutDescription = false;
    this.ref.dialog.showModal();
    this.$.folder = folder;
  }

  renderCallback() {
    ['folder', 'query', 'filterTags', 'withoutDescription'].forEach((name) => {
      this.sub(name, () => {
        this.$.selection = [];
        this.ref.scroller.scrollTop = 0;
        this.#update();
      }, false);
    });
    ['^images', '^sortBy', '^isSortReversed'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.sub('selection', ({ length }) => {
      this.$.hasSelection = length > 0;
      this.$.addText = length ? `Add ${length} ${length === 1 ? 'image' : 'images'}` : 'Add images';
    });
  }
}

ImagePicker.rootStyles = styles;
ImagePicker.template = template;

ImagePicker.reg('cit-image-picker');
