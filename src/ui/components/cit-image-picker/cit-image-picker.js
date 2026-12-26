import { configs } from '../../../node/CFG.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getGridItems } from '../../getGridItems.js';
import { Picker } from '../cit-picker/Picker.js';
import { getPickerTemplate } from '../cit-picker/tpl.js';

/** Folders of images, for adding images to a widget */
export class ImagePicker extends Picker {

  itemName = 'image';

  init$ = {
    ...this.commonState,
    title: 'Add images to',
    folder: '',
    query: '',
    /** @type {string[]} */
    filterTags: [],
    withoutDescription: false,

    onFolderOpen: (/** @type {string} */ path) => {
      this.$.folder = path;
    },

    onFolderUp: () => {
      let { folder } = this.$;
      if (folder !== this.#srcFolder) {
        this.$.folder = folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1);
      }
    },

    onItemOpen: (/** @type {import('../../getGridItems.js').GridItem} */ item) => {
      if (item.isFolder) {
        this.$.folder = item.id;
      } else {
        this.addItem(item);
      }
    },
  };

  get #srcFolder() {
    return getSrcFolder(configs[this.$['APP/collectionIndex']]);
  }

  /** @param {string[]} imgPaths */
  onAdd(imgPaths) {
    this.$['^onWidgetImagesAdd'](imgPaths);
  }

  getItems() {
    let { folder, query, filterTags, withoutDescription } = this.$;
    return getGridItems(this.$['^images'], {
      srcFolder: this.#srcFolder,
      folder,
      query,
      tags: filterTags,
      withoutDescription,
      sortBy: this.$['^sortBy'],
      isSortReversed: this.$['^isSortReversed'],
    });
  }

  /**
   * @param {string} name - of the widget
   * @param {string} folder
   */
  open(name, folder) {
    this.$.query = '';
    this.$.filterTags = [];
    this.$.withoutDescription = false;
    this.$.folder = folder;
    this.show(name);
  }

  renderCallback() {
    this.watch(['folder', 'query', 'filterTags', 'withoutDescription']);
    ['^images', '^sortBy', '^isSortReversed'].forEach((name) => {
      this.sub(name, this.update, false);
    });
  }
}

ImagePicker.template = getPickerTemplate('images');

ImagePicker.reg('cit-image-picker');
