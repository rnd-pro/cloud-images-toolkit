import { configs } from '../../../node/CFG.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { getWidgetItems } from '../../widgetItems.js';
import { Picker } from '../cit-picker/Picker.js';
import { getPickerTemplate } from '../cit-picker/tpl.js';

/** Saved widgets, for adding scenes to a story */
export class WidgetPicker extends Picker {

  itemName = 'scene';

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

  /** @param {string} name - of the story */
  open(name) {
    this.$.widgetQuery = '';
    this.$.widgetTypes = [];
    this.show(name);
  }

  renderCallback() {
    this.watch(['widgetQuery', 'widgetTypes']);
    ['^widgets', '^widgetSortBy', '^isWidgetSortReversed'].forEach((name) => {
      this.sub(name, this.update, false);
    });
  }
}

WidgetPicker.template = getPickerTemplate('Add scenes to', 'widgets');

WidgetPicker.reg('cit-widget-picker');
