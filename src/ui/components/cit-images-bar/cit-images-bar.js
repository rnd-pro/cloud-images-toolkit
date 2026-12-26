import Symbiote from '@symbiotejs/symbiote';
import { countTags } from '../../../iso/countTags.js';
import { findImages } from '../../../iso/findImages.js';
import { compareBySubNumber } from '../../../iso/sortBySubNumber.js';
import '../cit-menu/cit-menu.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** Tags are never empty, so this value can not be one of them */
const WITHOUT_DESCRIPTION = '';

const SORT_NAMES = {
  name: 'Name',
  date: 'Upload date',
  size: 'Size in pixels',
};

export class ImagesBar extends Symbiote {

  /** @type {number} */
  #searchTimeout;

  init$ = {
    crumbs: [],
    isRoot: true,
    upTitle: '',
    /** @type {import('../cit-menu/cit-menu.js').MenuItem[]} */
    filterItems: [],
    isFiltered: false,
    /** @type {import('../cit-menu/cit-menu.js').MenuItem[]} */
    sortItems: [],

    onCrumbClick: (e) => {
      let crumb = e.target.closest('cit-crumb');
      if (crumb?.$.path) {
        this.$['^onFolderOpen'](crumb.$.path);
      }
    },

    onNewFolder: (e) => {
      e.preventDefault();
      let { value } = this.ref.folderName;
      let names = value.split('/').map((name) => name.trim()).filter((name) => name && !/^\.+$/.test(name));
      this.ref.folderName.value = '';
      this.ref.newFolder.hidePopover();
      if (names.length) {
        this.$['^onFolderOpen'](`${this.$['^folder']}${names.join('/')}/`);
      }
    },

    onSearch: (e) => {
      window.clearTimeout(this.#searchTimeout);
      this.#searchTimeout = window.setTimeout(() => {
        this.$['^query'] = e.target.value.trim();
      }, 200);
    },

    onFilterSelect: (/** @type {string} */ value) => {
      if (value === WITHOUT_DESCRIPTION) {
        this.$['^withoutDescription'] = !this.$['^withoutDescription'];
        return;
      }
      let tags = this.$['^filterTags'];
      this.$['^filterTags'] = tags.includes(value) ? tags.filter((tag) => tag !== value) : [...tags, value];
    },

    onSortSelect: (/** @type {import('../../getGridItems.js').SortType} */ value) => {
      this.$['^isSortReversed'] = this.$['^sortBy'] === value && !this.$['^isSortReversed'];
      this.$['^sortBy'] = value;
    },

    onTileSize: (e) => {
      this.$['^tileSize'] = Number(e.target.value);
    },

    onGroundClick: (e) => {
      let ground = e.target.getAttribute('ground');
      if (ground) {
        this.$['^ground'] = ground;
      }
    },
  };

  #updateCrumbs() {
    let root = this.$['^folderTree'];
    if (!root) {
      return;
    }
    let { path } = root;
    let openedId = this.$['^openedId'];
    let names = (openedId || this.$['^folder']).slice(path.length).split('/').filter(Boolean);
    this.$.crumbs = [
      {
        name: root.name,
        path,
      },
      ...names.map((name, index) => {
        path += `${name}/`;
        let isImage = openedId && index === names.length - 1;
        return {
          name,
          path: isImage ? '' : path,
        };
      }),
    ];
    this.$.isRoot = this.$.crumbs.length === 1;
    this.$.upTitle = openedId ? 'Back to the folder' : 'Parent folder';
  }

  #updateFilterItems() {
    let images = this.$['^images'];
    let selectedTags = this.$['^filterTags'];
    let folderImages = findImages(images, {
      folder: this.$['^folder'],
    }).map((imgPath) => images[imgPath]);
    /** @type {Map<string, number>} */
    let tags = new Map([...selectedTags.map((tag) => /** @type {const} */ ([tag, 0])), ...countTags(folderImages)]);
    this.$.filterItems = [
      {
        value: WITHOUT_DESCRIPTION,
        name: 'Without description',
        mark: this.$['^withoutDescription'] ? 'check' : '',
        hint: folderImages.filter(({ alt }) => !alt).length,
        hasLine: false,
      },
      ...[...tags].sort(([a], [b]) => compareBySubNumber(a, b)).map(([tag, count], index) => ({
        value: tag,
        name: tag,
        mark: selectedTags.includes(tag) ? 'check' : '',
        hint: count,
        hasLine: !index,
      })),
    ];
    this.$.isFiltered = this.$['^withoutDescription'] || selectedTags.length > 0;
  }

  #updateSortItems() {
    this.$.sortItems = Object.entries(SORT_NAMES).map(([value, name]) => ({
      value,
      name,
      mark: value !== this.$['^sortBy'] ? '' : this.$['^isSortReversed'] ? 'arrow_upward' : 'arrow_downward',
      hint: '',
      hasLine: false,
    }));
  }

  renderCallback() {
    this.ref.newFolderButton.commandForElement = this.ref.newFolder;

    this.sub('^folder', () => {
      this.#updateCrumbs();
      this.#updateFilterItems();
    });
    this.sub('^images', () => {
      this.#updateFilterItems();
    }, false);
    ['^folderTree', '^openedId'].forEach((name) => {
      this.sub(name, () => this.#updateCrumbs(), false);
    });
    ['^filterTags', '^withoutDescription'].forEach((name) => {
      this.sub(name, () => this.#updateFilterItems(), false);
    });
    ['^sortBy', '^isSortReversed'].forEach((name) => {
      this.sub(name, () => this.#updateSortItems());
    });
    this.sub('^ground', (ground) => {
      this.querySelectorAll('[ground]').forEach((el) => {
        el.toggleAttribute('current', el.getAttribute('ground') === ground);
      });
    });
  }
}

ImagesBar.rootStyles = styles;
ImagesBar.template = template;

ImagesBar.reg('cit-images-bar');
