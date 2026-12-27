import Symbiote from '@symbiotejs/symbiote';
import { getCountText, getPlural } from '../../../iso/getCountText.js';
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

  /** Text of the button that chooses one item */
  chooseText = '';

  /** @type {((id: string) => void) | null} */
  #onChoose = null;

  /** The windows add their title, search and filters to it */
  commonState = {
    title: '',
    name: '',
    addText: '',
    canAdd: false,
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
      if (this.$.canAdd) {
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
    if (this.#onChoose) {
      this.#onChoose(ids[0]);
    } else {
      this.onAdd(ids);
    }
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

  /** @param {number} count - of the selected items */
  #getAddState(count) {
    return this.#onChoose ? {
      canAdd: count === 1,
      addText: this.chooseText,
    } : {
      canAdd: count > 0,
      addText: `Add ${count ? getCountText(count, this.itemName) : getPlural(this.itemName)}`,
    };
  }

  update = () => {
    if (this.isOpen) {
      this.$.gridItems = this.getItems();
      this.$.hasItems = this.$.gridItems.length > 0;
    }
  };

  /**
   * @param {string} title
   * @param {string} name - what gets the items
   * @param {((id: string) => void) | null} [onChoose] - for one item, otherwise all selected ones are added
   */
  show(title, name, onChoose = null) {
    this.#onChoose = onChoose;
    this.isOpen = true;
    this.$.title = title;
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
      this.set$(this.#getAddState(length));
    });
  }
}

Picker.rootStyles = styles;

export default Picker;
