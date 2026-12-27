import Symbiote from '@symbiotejs/symbiote';
import '../cit-menu/cit-menu.js';
import { AI_SOURCE } from './aiSource.js';
import { styles } from './css.js';
import { IMAGES_SOURCE } from './imagesSource.js';
import { PROBLEMS_SOURCE } from './problemsSource.js';
import { STORIES_SOURCE } from './storiesSource.js';
import { template } from './tpl.js';
import { VIDEOS_SOURCE } from './videosSource.js';
import { WIDGETS_SOURCE } from './widgetsSource.js';

/** @typedef {import('../cit-menu/cit-menu.js').MenuItem} MenuItem */

/**
 * What the bar works with. The fields are in the state of the view that has the bar
 * @typedef {Object} BarSource
 * @property {string[]} pathFields
 * @property {($: any) => { name: string, path: string }[]} getPath - `path` is empty for an opened item
 * @property {($: any) => string} [getStatus] - text after the path
 * @property {($: any) => string} getUpTitle
 * @property {($: any, path: string) => void} onPathClick
 * @property {($: any) => void} onUp
 * @property {boolean} [hasScenes] - they have a map and a test run
 * @property {ListTools} [listTools] - without them the bar has only the path and the background
 */

/**
 * @typedef {Object} ListTools
 * @property {string} queryName
 * @property {Record<string, string>} [sortNames] - without them the list has one order
 * @property {[string, string]} [sortFields] - the type and the direction
 * @property {ListFilter} [filter]
 */

/**
 * @typedef {Object} ListFilter
 * @property {string[]} fields
 * @property {($: any) => MenuItem[]} getItems
 * @property {($: any, value: string) => void} onSelect
 */

/** @type {Record<string, BarSource>} */
const SOURCES = {
  images: IMAGES_SOURCE,
  problems: PROBLEMS_SOURCE,
  widgets: WIDGETS_SOURCE,
  stories: STORIES_SOURCE,
  videos: VIDEOS_SOURCE,
  ai: AI_SOURCE,
};

/** Path, search, filter and sorting of the view, tile size and background */
export class ViewBar extends Symbiote {

  /** @type {number} */
  #searchTimeout;

  init$ = {
    crumbs: [],
    status: '',
    isRoot: true,
    isItemOpen: false,
    canAddFolder: false,
    canTestRun: false,
    canOpenMap: false,
    isMap: false,
    runIcon: '',
    runText: '',
    upTitle: '',
    hasFilter: false,
    /** @type {MenuItem[]} */
    filterItems: [],
    isFilterActive: false,
    hasSorting: false,
    /** @type {MenuItem[]} */
    sortItems: [],

    onUp: () => {
      this.#source.onUp(this.$);
    },

    onCrumbClick: (e) => {
      let crumb = e.target.closest('cit-crumb');
      if (crumb?.$.path) {
        this.#source.onPathClick(this.$, crumb.$.path);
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
        this.$[`^${this.#source.listTools.queryName}`] = e.target.value.trim();
      }, 200);
    },

    onFilterSelect: (/** @type {string} */ value) => {
      this.#source.listTools.filter.onSelect(this.$, value);
    },

    onSortSelect: (/** @type {string} */ value) => {
      let [typeName, directionName] = this.#source.listTools.sortFields;
      this.$[`^${directionName}`] = this.$[`^${typeName}`] === value && !this.$[`^${directionName}`];
      this.$[`^${typeName}`] = value;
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

  get #source() {
    return SOURCES[this.getAttribute('source')];
  }

  #updatePath = () => {
    let path = this.#source.getPath(this.$);
    this.$.crumbs = path;
    this.$.isRoot = path.length < 2;
    this.$.isItemOpen = path.at(-1)?.path === '';
    this.$.canAddFolder = !this.$.isItemOpen && this.hasAttribute('can-add-folder');
    this.$.status = this.#source.getStatus?.(this.$) || '';
    this.$.upTitle = this.#source.getUpTitle(this.$);
  };

  #updateFilter = () => {
    this.$.filterItems = this.#source.listTools.filter.getItems(this.$);
    this.$.isFilterActive = this.$.filterItems.some(({ mark }) => mark === 'check');
  };

  #updateSorting = () => {
    let { sortFields, sortNames } = this.#source.listTools;
    let [type, isReversed] = sortFields.map((name) => this.$[`^${name}`]);
    this.$.sortItems = Object.entries(sortNames).map(([value, name]) => ({
      value,
      name,
      mark: value !== type ? '' : isReversed ? 'arrow_upward' : 'arrow_downward',
      hint: '',
      hasLine: false,
    }));
  };

  /**
   * @param {string[]} names
   * @param {() => void} update
   */
  #subscribe(names, update) {
    names.forEach((name) => this.sub(`^${name}`, update, false));
    update();
  }

  #initListTools() {
    let { filter, sortFields, queryName } = this.#source.listTools;
    this.$.hasFilter = Boolean(filter);
    this.$.hasSorting = Boolean(sortFields);
    if (filter) {
      this.#subscribe(filter.fields, this.#updateFilter);
    }
    if (sortFields) {
      this.#subscribe(sortFields, this.#updateSorting);
    }
    this.sub(`^${queryName}`, (query) => {
      // A space at the end of the text that is being typed stays
      if (this.ref.search.value.trim() !== query) {
        this.ref.search.value = query;
      }
    });
  }

  renderCallback() {
    this.ref.newFolderButton.commandForElement = this.ref.newFolder;

    this.#subscribe(this.#source.pathFields, this.#updatePath);
    if (this.#source.listTools) {
      this.#initListTools();
    }
    if (this.#source.hasScenes) {
      this.#subscribe(['isTestRun', 'isStoryOpen', 'canRunStory', 'sceneId', 'isMapShown'], () => {
        let isRunning = this.$['^isTestRun'];
        this.$.canTestRun = this.$['^isStoryOpen'] && this.$['^canRunStory'];
        this.$.canOpenMap = this.$['^isStoryOpen'] && !isRunning && Boolean(this.$['^sceneId']);
        this.$.isMap = this.$['^isMapShown'];
        this.$.runIcon = isRunning ? 'stop' : 'play_arrow';
        this.$.runText = isRunning ? 'Stop test run' : 'Test run';
      });
    }
    this.sub('^ground', (ground) => {
      this.querySelectorAll('[ground]').forEach((el) => {
        el.toggleAttribute('current', el.getAttribute('ground') === ground);
      });
    });
  }
}

ViewBar.rootStyles = styles;
ViewBar.template = template;

ViewBar.reg('cit-view-bar');
