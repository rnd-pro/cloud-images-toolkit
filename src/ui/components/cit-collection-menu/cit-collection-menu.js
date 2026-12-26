import Symbiote, { html } from '@symbiotejs/symbiote';
import { configs } from '../../../node/CFG.js';
import { getProblemsCount } from '../../problemGroups.js';
import '../cit-menu/cit-menu.js';

const SETTINGS = 'settings';
const PROBLEMS = 'problems';
const SHORTCUTS = 'shortcuts';

export class CollectionMenu extends Symbiote {

  init$ = {
    name: '',
    /** @type {import('../cit-menu/cit-menu.js').MenuItem[]} */
    items: [],

    onSelect: async (/** @type {string} */ value) => {
      if (value === PROBLEMS) {
        this.$['^onProblemsOpen']();
      } else if (value === SETTINGS) {
        this.$['^onSettingsOpen']();
      } else if (value === SHORTCUTS) {
        this.$['^onShortcutsOpen']();
      } else if (await this.$['^canLeaveWidget']()) {
        this.$['APP/collectionIndex'] = Number(value);
      }
    },
  };

  #update = () => {
    let current = this.$['APP/collectionIndex'];
    /** @type {CollectionReport} */
    let report = this.$['^report'];
    this.$.name = configs[current].name;
    this.$.items = [
      ...configs.map(({ name }, index) => ({
        value: String(index),
        name,
        mark: index === current ? 'check' : '',
        hint: '',
        hasLine: false,
      })),
      {
        value: PROBLEMS,
        name: report ? 'Problems' : 'Check for problems',
        mark: 'fact_check',
        hint: report ? getProblemsCount(report) : '',
        hasLine: true,
      },
      {
        value: SETTINGS,
        name: 'Settings',
        mark: 'settings',
        hint: '',
        hasLine: false,
      },
      {
        value: SHORTCUTS,
        name: 'Keyboard shortcuts',
        mark: 'keyboard',
        hint: '?',
        hasLine: false,
      },
    ];
  };

  renderCallback() {
    this.sub('APP/collectionIndex', this.#update);
    this.sub('^report', this.#update, false);
  }
}

CollectionMenu.template = html`
<cit-menu icon="arrow_drop_down" caption="Collection" ${{'$.label': 'name', '$.items': 'items', '$.onSelect': 'onSelect'}}></cit-menu>
`;

CollectionMenu.reg('cit-collection-menu');
