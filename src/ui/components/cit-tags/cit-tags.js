import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

/**
 * @typedef {Object} TagItem
 * @property {string} name
 * @property {string} hint - which part of the images has it, empty if all of them
 * @property {boolean} isNew - the collection does not have it yet
 */

/** Tags with buttons, they are laid out by the parent */
export class CitTags extends Symbiote {

  init$ = {
    /** @type {TagItem[]} */
    tags: [],
    /** @type {((name: string) => void) | null} */
    onAdd: null,
    /** @type {((name: string, el: CitTags) => void) | null} */
    onRemove: null,

    onTagClick: (e) => {
      let button = e.target.closest('button');
      let name = button?.closest('cit-tag').$.name;
      if (button?.hasAttribute('remove')) {
        this.$.onRemove(name, this);
      } else if (button) {
        this.$.onAdd?.(name);
      }
    },
  };
}

CitTags.rootStyles = css`
cit-tags {
  &,
  > div {
    display: contents;
  }

  cit-tag {
    display: flex;
    max-width: 100%;
    height: var(--ui-size);
    background-color: var(--color-1);
    border-radius: var(--radius-min);
    font-size: var(--text-min);

    button {
      &[add] {
        display: block;
        min-width: 0;
        padding: 0 0 0 12px;
        overflow: hidden;
        text-overflow: ellipsis;

        &[disabled] {
          opacity: 1;
        }
      }

      &[remove] {
        width: var(--ui-size);
        padding: 0;

        span {
          margin: 0;
          transform: none;
          font-size: 14px !important;
          opacity: .6;
        }
      }
    }

    i {
      margin-right: 4px;
      font-style: normal;
      color: var(--color-value);
    }

    small {
      margin-left: 6px;
      font-size: inherit;
      opacity: .6;
    }
  }
}
`;

CitTags.template = html`
<div itemize="tags" item-tag="cit-tag" ${{onclick: 'onTagClick'}}>
  <template>
    <button add title="Add to all" ${{'@disabled': '!hint'}}><i title="New in this collection" ${{'@hidden': '!isNew'}}>+</i>{{name}}<small>{{hint}}</small></button>
    <button remove title="Remove">${icon('close')}</button>
  </template>
</div>
`;

CitTags.reg('cit-tags');
