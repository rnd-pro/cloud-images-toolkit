import Symbiote, { html, css } from '@symbiotejs/symbiote';

/**
 * @typedef {Object} MenuItem
 * @property {string} value
 * @property {string} name
 * @property {string} [mark] - name of the icon
 * @property {string | number} [hint]
 * @property {boolean} [hasLine] - a line above the item
 */

export class CitMenu extends Symbiote {

  init$ = {
    label: '',
    caption: '',
    icon: '',
    isActive: false,
    /** @type {MenuItem[]} */
    items: [],
    /** @type {(value: string) => void} */
    onSelect: null,

    onItemClick: (e) => {
      let item = e.target.closest('button')?.closest('cit-menu-item');
      if (!item) {
        return;
      }
      this.$.onSelect(item.$.value);
      if (!this.hasAttribute('stay-open')) {
        this.ref.menu.hidePopover();
      }
    },
  };

  renderCallback() {
    this.ref.button.commandForElement = this.ref.menu;
    this.ref.button.toggleAttribute('accent', this.hasAttribute('accent'));
  }
}

CitMenu.bindAttributes({
  label: 'label',
  caption: 'caption',
  icon: 'icon',
});

CitMenu.rootStyles = css`
cit-menu {
  display: contents;

  &[hidden] {
    display: none;
  }

  [menu] {
    max-height: 60vh;
    overflow: auto;

    cit-menu-item {
      display: block;
    }

    [mark] {
      width: var(--icon-size-min);
    }

    [hint] {
      margin-left: auto;
      padding-left: var(--gap-max);
      color: var(--color-quiet);
    }
  }
}
`;

CitMenu.template = html`
<button ref="button" command="toggle-popover" ${{'@round': '!label', '@active': 'isActive', '@title': 'caption'}}>
  {{label}}<span right-icon class="material-symbols-outlined">{{icon}}</span>
</button>
<div menu popover ref="menu" itemize="items" item-tag="cit-menu-item" ${{onclick: 'onItemClick'}}>
  <template>
    <hr ${{'@hidden': '!hasLine'}}>
    <button><span mark class="material-symbols-outlined">{{mark}}</span>{{name}}<small hint>{{hint}}</small></button>
  </template>
</div>
`;

CitMenu.reg('cit-menu');
