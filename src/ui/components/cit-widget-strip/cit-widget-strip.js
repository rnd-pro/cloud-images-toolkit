import Symbiote from '@symbiotejs/symbiote';
import { compareBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getImageCount } from '../../../iso/widgetImageList.js';
import { getNextSelection } from '../../getNextSelection.js';
import { getMovedOrder, getWidgetImages, orderImages, withCaption } from '../../widgetImages.js';
import { getWidgetType } from '../../widgetTypes.js';
import '../cit-preview/cit-preview.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const PICTURE_SIZE = 130;

/** Images of the opened widget: their order, captions, adding and removing */
export class WidgetStrip extends Symbiote {

  #anchorIndex = 0;

  /** The dragged images are put before the image with this position */
  #dropPosition = -1;

  init$ = {
    hasImages: false,
    hasCaptions: false,
    count: 0,
    hasSelection: false,
    canSort: false,
    cards: [],

    onCardsClick: (e) => {
      let index = this.#getIndex(e);
      if (index === -1 || e.target.localName === 'input') {
        return;
      }
      this.$['^widgetImages'] = getNextSelection({
        items: this.$.cards,
        selection: this.$['^widgetImages'],
        index,
        anchorIndex: this.#anchorIndex,
        keys: e,
      });
      if (!e.shiftKey) {
        this.#anchorIndex = index;
      }
    },

    onCaptionInput: (e) => {
      let index = this.#getIndex(e);
      this.$['^onWidgetChange'](withCaption(this.#widget, index, e.target.value), `caption-${index}`);
    },

    onDragStart: (e) => {
      let index = this.#getIndex(e);
      if (!this.$['^widgetImages'].includes(index)) {
        this.$['^widgetImages'] = [index];
      }
      this.#dropPosition = index;
      e.dataTransfer.effectAllowed = 'move';
      // Firefox does not start without data
      e.dataTransfer.setData('text/plain', '');
    },

    onDragOver: (e) => {
      let card = e.target.closest('cit-widget-card');
      if (this.#dropPosition === -1 || !card) {
        return;
      }
      e.preventDefault();
      let { left, width } = card.getBoundingClientRect();
      let isAfter = e.clientX > left + width / 2;
      this.#dropPosition = this.#getIndex(e) + (isAfter ? 1 : 0);
      this.ref.mark.style.left = `${card.offsetLeft + (isAfter ? card.offsetWidth : 0)}px`;
      this.ref.mark.hidden = false;
    },

    onDrop: (e) => {
      if (this.#dropPosition === -1) {
        return;
      }
      e.preventDefault();
      let moved = new Set(this.$['^widgetImages']);
      let order = getMovedOrder(this.$.count, moved, this.#dropPosition);
      this.#setOrder(order, [...moved]);
    },

    onDragEnd: () => {
      this.#dropPosition = -1;
      this.ref.mark.hidden = true;
    },

    onSort: () => {
      let images = getWidgetImages(this.#widget, this.$['^pathsById']);
      let order = [...images.keys()].sort((a, b) => compareBySubNumber(images[a], images[b]));
      this.#setOrder(order, this.$['^widgetImages']);
    },

    onRemove: () => {
      this.$['^onWidgetImagesRemove']();
    },
  };

  /** @returns {WidgetData} */
  get #widget() {
    return this.$['^widget'];
  }

  /** @param {Event} e */
  #getIndex(e) {
    let card = /** @type {Element} */ (e.target).closest('cit-widget-card');
    return card ? [...card.parentElement.children].indexOf(card) : -1;
  }

  /**
   * @param {number[]} order
   * @param {number[]} selected - old positions
   */
  #setOrder(order, selected) {
    this.$['^onWidgetChange'](orderImages(this.#widget, order));
    this.$['^widgetImages'] = selected.map((index) => order.indexOf(index)).sort((a, b) => a - b);
  }

  #update = () => {
    if (!this.#widget) {
      return;
    }
    let { imsType, captions } = this.#widget;
    let images = getWidgetImages(this.#widget, this.$['^pathsById']);
    let selected = new Set(this.$['^widgetImages']);
    this.$.hasImages = Boolean(getWidgetType(imsType).hasImages);
    this.$.hasCaptions = imsType === 'gallery';
    this.$.count = getImageCount(this.#widget);
    this.$.hasSelection = selected.size > 0;
    this.$.canSort = images.length > 1;
    this.$.cards = images.map((source, index) => ({
      // Positions, for the selection
      content: [index],
      pictures: [source],
      size: PICTURE_SIZE,
      number: index + 1,
      hint: source,
      caption: captions?.[index] ?? '',
      isSelected: selected.has(index),
    }));
  };

  renderCallback() {
    ['^widget', '^pathsById'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.sub('^widgetImages', (/** @type {number[]} */ selected) => {
      this.#update();
      this.querySelectorAll('cit-widget-card')[selected.at(-1)]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    });
  }
}

WidgetStrip.rootStyles = styles;
WidgetStrip.template = template;

WidgetStrip.reg('cit-widget-strip');
