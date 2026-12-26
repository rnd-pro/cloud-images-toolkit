import Symbiote from '@symbiotejs/symbiote';
import { getCountText, getPlural } from '../../deleteQuestions.js';
import { runShortcut } from '../../shortcuts.js';
import '../cit-image-grid/cit-image-grid.js';
import '../cit-view-bar/cit-view-bar.js';
import { styles } from './css.js';

/** @typedef {import('../../getGridItems.js').GridItem} GridItem */

/** @type {import('../../shortcuts.js').Shortcuts} */
const KEYS = {
  Backspace: (state) => state.onFolderUp?.(),
  Enter: (state) => state.onAddClick(),
  'Mod+a': (state) => state.selectAll(),
};

/** A window with the same list as in a view, but with its own search and selection */
export class Picker extends Symbiote {

  isOpen = false;

  /** What it adds */
  itemName = '';

  /** The windows add their search and filters to it */
  commonState = {
    name: '',
    addText: '',
    hasSelection: false,
    hasItems: true,
    openedId: '',
    /** @type {GridItem[]} */
    gridItems: [],
    /** @type {string[]} */
    selection: [],

    onItemOpen: (/** @type {GridItem} */ item) => {
      this.addItem(item);
    },

    selectAll: () => {
      this.$.selection = this.$.gridItems.flatMap(({ content }) => content);
    },

    onAddClick: () => {
      // As they are in the grid, not in the order of clicks
      let selected = new Set(this.$.selection);
      if (selected.size) {
        this.#add(this.$.gridItems.flatMap(({ content }) => content).filter((id) => selected.has(id)));
      }
    },

    onKey: (/** @type {KeyboardEvent} */ e) => {
      runShortcut(e, this.$, KEYS);
    },

    onCancel: () => {
      this.ref.dialog.close();
    },

    onClose: () => {
      this.isOpen = this.ref.dialog.open;
    },
  };

  /** @param {string[]} ids */
  #add(ids) {
    this.ref.dialog.close();
    this.onAdd(ids);
  }

  /** @param {GridItem} item */
  addItem({ content }) {
    this.#add(content);
  }

  /** @param {string[]} ids */
  onAdd(ids) {}

  /** @returns {GridItem[]} */
  getItems() {
    return [];
  }

  update = () => {
    if (this.isOpen) {
      this.$.gridItems = this.getItems();
      this.$.hasItems = this.$.gridItems.length > 0;
    }
  };

  /** @param {string} name - of the widget or the story that gets the items */
  show(name) {
    this.isOpen = true;
    this.$.name = name;
    this.$.selection = [];
    this.ref.dialog.showModal();
    this.update();
  }

  /** @param {string[]} fields - search and filters of the window */
  watch(fields) {
    fields.forEach((field) => {
      this.sub(field, () => {
        this.$.selection = [];
        this.ref.scroller.scrollTop = 0;
        this.update();
      }, false);
    });
    this.sub('selection', ({ length }) => {
      this.$.hasSelection = length > 0;
      this.$.addText = `Add ${length ? getCountText(length, this.itemName) : getPlural(this.itemName)}`;
    });
  }
}

Picker.rootStyles = styles;

export default Picker;
