import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { itemizeProcessor } from '@symbiotejs/symbiote/core/itemizeProcessor.js';
import { itemizeProcessor as keyedItemizeProcessor } from '@symbiotejs/symbiote/core/itemizeProcessor-keyed.js';
import { getMarks } from '../../getMarks.js';
import { getNextSelection } from '../../getNextSelection.js';
import { getVideoStatus } from '../../getVideoStatus.js';
import { formatDuration } from '../../videoFacts.js';
import '../cit-tile/cit-tile.js';

/** @type {Partial<Record<ActivityState, string>>} */
const MARK_ICONS = {
  waiting: 'schedule',
  running: 'progress_activity',
  failed: 'error',
};

const GAP = 10;
const CAPTION_SIZE = 20;

/** Rows above and below the visible part */
const EXTRA_ROWS = 2;

/** Images, videos, folders or widgets. Only the visible tiles are in the page, so their number does not matter */
export class ImageGrid extends Symbiote {

  #columns = 1;
  #rowSize = 1;
  #firstRow = 0;
  #anchorId = '';

  /** @type {HTMLElement} */
  #scroller;

  /** @type {ResizeObserver} */
  #resizeObserver;

  init$ = {
    tiles: [],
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

  /** Hidden part of the grid above the visible area. There can be other content before the grid */
  get #scrollTop() {
    return this.#scroller.getBoundingClientRect().top - this.getBoundingClientRect().top;
  }

  #getFirstRow() {
    return Math.max(0, Math.floor(this.#scrollTop / this.#rowSize) - EXTRA_ROWS);
  }

  #updateTiles = () => {
    // The grid is under an opened image, or it is not needed any more
    if (!this.#scroller.clientWidth || !this.isConnected) {
      return;
    }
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
    let marks = getMarks(this.$['^tasks'], this.$['^folder']);
    this.$.tiles = this.#items.slice(this.#firstRow * this.#columns, lastRow * this.#columns).map(({ id, name, isFolder, content, newPaths, pictures, count, icon, hint, isBroken, state, isEdited = false, video, otherService = '' }) => {
      let task = marks.get(id);
      let videoStatus = getVideoStatus(video || {}, video && task);
      let usedPictures = pictures || (content.length ? content : newPaths);
      return {
        id,
        name,
        isFolder,
        isEdited,
        content: usedPictures,
        size: tileSize,
        count: count ?? (isFolder ? content.length + newPaths.length : ''),
        isSelected: content.length > 0 && content.every((imgPath) => selected.has(imgPath)),
        mark: video ? '' : MARK_ICONS[task?.state || state] || icon || '',
        state: task?.state || state || (isBroken ? 'failed' : ''),
        hasPicture: usedPictures.length > 0,
        isPale: video ? Boolean(videoStatus.status) : !isFolder && (task?.type === 'upload' || task?.type === 'delete' && task.state !== 'failed'),
        hint: hint ?? [id, task?.error || video?.error].filter(Boolean).join('\n'),
        isVideo: Boolean(video),
        otherService,
        isChanged: video?.localFile === 'changed' && !task,
        duration: videoStatus.status ? '' : formatDuration(video?.duration),
        ...videoStatus,
      };
    });
  };

  /** @param {MouseEvent} e */
  #getItemIndex(e) {
    let id = /** @type {any} */ (e.target).closest('cit-tile')?.$.id;
    return this.#items.findIndex((item) => item.id === id);
  }

  get #selectedIndex() {
    let selected = new Set(this.$['^selection']);
    return this.#items.findIndex(({ content }) => content.some((imgPath) => selected.has(imgPath)));
  }

  /**
   * @param {number} index
   * @param {ScrollBehavior} behavior
   */
  #scrollToItem(index, behavior) {
    this.#scroller.scrollBy({
      top: Math.floor(index / this.#columns) * this.#rowSize - this.#scrollTop - (this.#scroller.clientHeight - this.#rowSize) / 2,
      behavior,
    });
  }

  scrollToSelection() {
    let index = this.#selectedIndex;
    if (index !== -1) {
      this.#scrollToItem(index, 'smooth');
    }
  }

  /** After an opened image: the grid moves only if the last image is not visible */
  showSelection() {
    this.#updateTiles();
    let index = this.#selectedIndex;
    if (index === -1) {
      return;
    }
    this.#anchorId = this.#items[index].id;
    let top = Math.floor(index / this.#columns) * this.#rowSize - this.#scrollTop;
    if (top < 0 || top + this.#rowSize > this.#scroller.clientHeight) {
      this.#scrollToItem(index, 'instant');
    }
  }

  #onScroll = () => {
    if (this.#getFirstRow() !== this.#firstRow) {
      this.#updateTiles();
    }
  };

  renderCallback() {
    this.#scroller = this.closest('[scroller]');

    this.onclick = (e) => {
      let index = this.#getItemIndex(e);
      if (index === -1) {
        this.$['^selection'] = [];
        return;
      }
      let { id, isFolder, content } = this.#items[index];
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
      if (!isFolder && !content.length) {
        this.$['^onActivityOpen']();
      }
    };

    this.ondblclick = (e) => {
      let item = this.#items[this.#getItemIndex(e)];
      if (item) {
        this.$['^onItemOpen'](item);
      }
    };

    ['^gridItems', '^selection', '^tileSize', '^tasks'].forEach((name) => {
      this.sub(name, this.#updateTiles, false);
    });

    this.#scroller.addEventListener('scroll', this.#onScroll, {
      passive: true,
    });
    this.#resizeObserver = new ResizeObserver(this.#updateTiles);
    this.#resizeObserver.observe(this.#scroller);
  }

  destroyCallback() {
    this.#scroller.removeEventListener('scroll', this.#onScroll);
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
