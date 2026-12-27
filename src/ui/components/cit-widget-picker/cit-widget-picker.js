import { configs } from '../../../node/CFG.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getWidgetItems } from '../../widgetItems.js';
import { Picker } from '../cit-picker/Picker.js';
import { getPickerTemplate } from '../cit-picker/tpl.js';

/** Saved widgets, for adding scenes to a story or for a scene that has lost its widget */
export class WidgetPicker extends Picker {

  itemName = 'scene';

  chooseText = 'Use widget';

  init$ = {
    ...this.commonState,
    widgetQuery: '',
    /** @type {string[]} */
    widgetTypes: [],
    // The bar shows only the list
    isWidgetOpen: false,
    editedSceneId: '',
  };

  /** @param {string[]} hashes */
  onAdd(hashes) {
    this.$['^onScenesAdd'](hashes);
  }

  getItems() {
    let { widgetQuery, widgetTypes } = this.$;
    return getWidgetItems(this.$['^widgets'], {
      pathsById: this.$['^pathsById'],
      srcFolder: getSrcFolder(configs[this.$['APP/collectionIndex']]),
      query: widgetQuery,
      types: widgetTypes,
      sortBy: this.$['^widgetSortBy'],
      isSortReversed: this.$['^isWidgetSortReversed'],
    }).filter(({ isBroken }) => !isBroken);
  }

  /**
   * @param {string} title
   * @param {string} name
   * @param {(hash: string) => void} [onChoose]
   */
  #open(title, name, onChoose) {
    this.$.widgetQuery = '';
    this.$.widgetTypes = [];
    this.show(title, name, onChoose);
  }

  /** @param {string} name - of the story */
  open(name) {
    this.#open('Add scenes to', name);
  }

  /**
   * One widget instead of the lost one
   * @param {string} name - of the scene
   * @param {(hash: string) => void} onChoose
   */
  choose(name, onChoose) {
    this.#open('Choose a widget for', name, onChoose);
  }

  renderCallback() {
    this.watch(['widgetQuery', 'widgetTypes']);
    ['^widgets', '^widgetSortBy', '^isWidgetSortReversed'].forEach((name) => {
      this.sub(name, this.update, false);
    });
  }
}

WidgetPicker.template = getPickerTemplate('widgets');

WidgetPicker.reg('cit-widget-picker');
