import { configs } from '../../../node/CFG.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getGridItems } from '../../getGridItems.js';
import { Picker } from '../cit-picker/Picker.js';
import { getPickerTemplate } from '../cit-picker/tpl.js';

/** Folders of images, for adding images to a widget or for a watermark */
export class ImagePicker extends Picker {

  itemName = 'image';

  chooseText = 'Use image';

  /** @type {(imgPaths: string[]) => void} */
  #onAdd;

  init$ = {
    ...this.commonState,
    folder: '',
    query: '',
    /** @type {string[]} */
    filterTags: [],
    withoutDescription: false,
    // The bar shows only the list
    editStatus: '',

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
    this.#onAdd(imgPaths);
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
   * @param {string} title
   * @param {string} name
   * @param {string} place - a folder, or an image in it
   * @param {(imgPath: string) => void} [onChoose]
   */
  #open(title, name, place, onChoose) {
    this.$.query = '';
    this.$.filterTags = [];
    this.$.withoutDescription = false;
    this.$.folder = place.slice(0, place.lastIndexOf('/') + 1);
    this.show(title, name, onChoose);
  }

  /**
   * @param {string} name - of the widget, or of something else that gets the images
   * @param {string} place
   * @param {(imgPaths: string[]) => void} onAdd
   */
  open(name, place, onAdd) {
    this.#onAdd = onAdd;
    this.#open('Add images to', name, place);
  }

  /**
   * @param {string} name - of what the image is for
   * @param {string} place
   * @param {(imgPath: string) => void} onChoose
   */
  choose(name, place, onChoose) {
    this.#open('Choose an image for', name, place, onChoose);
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
