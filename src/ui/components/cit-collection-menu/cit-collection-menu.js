import Symbiote, { html } from '@symbiotejs/symbiote';
import { configs } from '../../../node/CFG.js';
import '../cit-menu/cit-menu.js';

const SETTINGS = 'settings';

export class CollectionMenu extends Symbiote {

  init$ = {
    name: '',
    /** @type {import('../cit-menu/cit-menu.js').MenuItem[]} */
    items: [],

    onSelect: (/** @type {string} */ value) => {
      if (value === SETTINGS) {
        this.$['APP/collectionProfilesActive'] = true;
      } else if (this.$['^canLeaveWidget']()) {
        this.$['APP/collectionIndex'] = Number(value);
      }
    },
  };

  renderCallback() {
    this.sub('APP/collectionIndex', (current) => {
      this.$.name = configs[current].name;
      this.$.items = [
        ...configs.map(({ name }, index) => ({
          value: String(index),
          name,
          mark: index === current ? 'check' : '',
          hasLine: false,
        })),
        {
          value: SETTINGS,
          name: 'Settings',
          mark: 'settings',
          hasLine: true,
        },
      ];
    });
  }
}

CollectionMenu.template = html`
<cit-menu icon="arrow_drop_down" caption="Collection" ${{'$.label': 'name', '$.items': 'items', '$.onSelect': 'onSelect'}}></cit-menu>
`;

CollectionMenu.reg('cit-collection-menu');
