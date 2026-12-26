import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { itemizeProcessor } from '@symbiotejs/symbiote/core/itemizeProcessor.js';
import { itemizeProcessor as keyedItemizeProcessor } from '@symbiotejs/symbiote/core/itemizeProcessor-keyed.js';
import { CFG, configs } from '../../../node/CFG.js';
import { getPreviewUrl } from '../../../iso/getImgUrl.js';
import { getNextSelection } from '../../getNextSelection.js';
import '../cit-tile/cit-tile.js';

const GAP = 10;
const CAPTION_SIZE = 20;

/** Rows above and below the visible part */
const EXTRA_ROWS = 2;

/** Only the visible tiles are in the page, so the size of a folder does not matter */
export class ImageGrid extends Symbiote {

  #columns = 1;
  #rowSize = 1;
  #firstRow = 0;
  #anchorId = '';

  /** @type {ResizeObserver} */
  #resizeObserver;

  init$ = {
    tiles: [],

    getPreview: (/** @type {string} */ imgPath) => {
      return this.#getUrl(imgPath, this.$['^tileSize'] * window.devicePixelRatio);
    },
  };

  constructor() {
    super();
    this.templateProcessors.delete(itemizeProcessor);
    this.templateProcessors = new Set([keyedItemizeProcessor, ...this.templateProcessors]);
  }

  /** @returns {import('../../getGridItems.js').GridItem[]} */
  get #items() {
    return this.$['^gridItems'];
  }

  get #scroller() {
    return this.closest('[scroller]');
  }

  /**
   * @param {string} imgPath
   * @param {number} minSize
   */
  #getUrl(imgPath, minSize) {
    return getPreviewUrl(configs[this.$['APP/collectionIndex']] || CFG, this.$['^images'][imgPath].cdnId, minSize);
  }

  #getFirstRow() {
    return Math.max(0, Math.floor(this.#scroller.scrollTop / this.#rowSize) - EXTRA_ROWS);
  }

  #updateTiles = () => {
    let tileSize = this.$['^tileSize'];
    this.#columns = Math.max(1, Math.floor((this.clientWidth - GAP) / (tileSize + GAP)));
    this.#rowSize = tileSize + CAPTION_SIZE + GAP;
    this.style.height = `${Math.ceil(this.#items.length / this.#columns) * this.#rowSize + GAP}px`;

    this.#firstRow = this.#getFirstRow();
    let lastRow = this.#firstRow + Math.ceil(this.#scroller.clientHeight / this.#rowSize) + EXTRA_ROWS * 2 + 1;
    this.ref.tiles.style.top = `${this.#firstRow * this.#rowSize + GAP}px`;
    this.ref.tiles.style.gridTemplateColumns = `repeat(${this.#columns}, ${tileSize}px)`;
    this.ref.tiles.style.gridAutoRows = `${tileSize + CAPTION_SIZE}px`;

    let selected = new Set(this.$['^selection']);
    this.$.tiles = this.#items.slice(this.#firstRow * this.#columns, lastRow * this.#columns).map((item) => ({
      ...item,
      src: this.$.getPreview(item.content[0]),
      count: item.isFolder ? item.content.length : '',
      isSelected: item.content.every((imgPath) => selected.has(imgPath)),
      isCurrent: item.id === this.$['^currentId'],
    }));
  };

  /** @param {MouseEvent} e */
  #getItemIndex(e) {
    let id = /** @type {any} */ (e.target).closest('cit-tile')?.$.id;
    return this.#items.findIndex((item) => item.id === id);
  }

  scrollToCurrent() {
    let index = this.#items.findIndex(({ id }) => id === this.$['^currentId']);
    if (index !== -1) {
      this.#scroller.scrollTo({
        top: Math.floor(index / this.#columns) * this.#rowSize - (this.#scroller.clientHeight - this.#rowSize) / 2,
        behavior: 'smooth',
      });
    }
  }

  renderCallback() {
    this.onclick = (e) => {
      let index = this.#getItemIndex(e);
      if (index === -1) {
        this.$['^selection'] = [];
        this.$['^currentId'] = '';
        return;
      }
      let { id, isFolder } = this.#items[index];
      let anchorIndex = this.#items.findIndex((item) => item.id === this.#anchorId);
      this.$['^selection'] = getNextSelection({
        items: this.#items,
        selection: this.$['^selection'],
        index,
        anchorIndex: anchorIndex === -1 ? index : anchorIndex,
        keys: e,
      });
      if (!e.shiftKey || anchorIndex === -1) {
        this.#anchorId = id;
      }
      this.$['^currentId'] = isFolder ? '' : id;
    };

    this.ondblclick = (e) => {
      let item = this.#items[this.#getItemIndex(e)];
      if (item?.isFolder) {
        this.$['^onFolderOpen'](item.id);
      } else if (item) {
        window.open(this.#getUrl(item.id, Infinity), '_blank');
      }
    };

    ['^gridItems', '^selection', '^currentId', '^tileSize'].forEach((name) => {
      this.sub(name, this.#updateTiles, false);
    });

    this.#scroller.addEventListener('scroll', () => {
      if (this.#getFirstRow() !== this.#firstRow) {
        this.#updateTiles();
      }
    }, {
      passive: true,
    });
    this.#resizeObserver = new ResizeObserver(this.#updateTiles);
    this.#resizeObserver.observe(this.#scroller);
  }

  destroyCallback() {
    this.#resizeObserver.disconnect();
  }
}

ImageGrid.rootStyles = css`
cit-image-grid {
  display: block;
  position: relative;

  &[hidden] {
    display: none;
  }

  > div {
    position: absolute;
    left: 0;
    right: 0;
    display: grid;
    gap: 10px;
    justify-content: center;
  }
}
`;

ImageGrid.template = html`
<div ref="tiles" itemize="tiles" item-tag="cit-tile"></div>
`;

ImageGrid.reg('cit-image-grid');
