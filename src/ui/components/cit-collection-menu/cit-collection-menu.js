import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { configs } from '../../../node/CFG.js';
import { icon } from '../../icon.js';

export class CollectionMenu extends Symbiote {

  init$ = {
    name: '',
    collections: [],

    onSelect: (e) => {
      let item = e.target.closest('cit-collection-menu-item');
      if (item) {
        this.$['APP/collectionIndex'] = item.$.index;
        this.ref.menu.hidePopover();
      }
    },

    onSettings: () => {
      this.$['APP/collectionProfilesActive'] = true;
      this.ref.menu.hidePopover();
    },
  };

  renderCallback() {
    this.sub('APP/collectionIndex', (current) => {
      this.$.name = configs[current].name;
      this.$.collections = configs.map(({ name }, index) => ({
        name,
        index,
        mark: index === current ? 'check' : '',
      }));
    });
  }
}

CollectionMenu.rootStyles = css`
cit-collection-menu {
  display: contents;

  [mark] {
    width: var(--icon-size-min);
  }
}
`;

CollectionMenu.template = html`
<button commandfor="collection-menu" command="toggle-popover" title="Collection">
  {{name}}${icon('arrow_drop_down', true)}
</button>
<div id="collection-menu" menu popover ref="menu">
  <div itemize="collections" item-tag="cit-collection-menu-item" ${{onclick: 'onSelect'}}>
    <template>
      <button><span mark class="material-symbols-outlined">{{mark}}</span>{{name}}</button>
    </template>
  </div>
  <hr>
  <button ${{onclick: 'onSettings'}}>${icon('settings')}Settings</button>
</div>
`;

CollectionMenu.reg('cit-collection-menu');
