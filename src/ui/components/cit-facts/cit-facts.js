import Symbiote, { html, css } from '@symbiotejs/symbiote';

/** Names with values, a click copies the full value */
export class CitFacts extends Symbiote {

  init$ = {
    /** @type {import('../../getFacts.js').Fact[]} */
    facts: [],

    onFactClick: async (e) => {
      let value = e.target.closest('cit-fact')?.$.value;
      if (value) {
        await navigator.clipboard.writeText(value);
        this.$['^message'] = 'Value copied to clipboard.';
      }
    },
  };
}

CitFacts.rootStyles = css`
cit-facts {
  display: block;
  padding: 4px 8px;
  background-color: var(--bg-well);
  border-radius: var(--radius-min);
  font-size: var(--text-min);
  line-height: 22px;

  &[hidden] {
    display: none;
  }

  cit-fact {
    display: flex;
    justify-content: space-between;
    gap: var(--gap-mid);
    white-space: nowrap;

    span {
      color: var(--color-quiet);
    }

    b {
      overflow: hidden;
      text-overflow: ellipsis;
      font-weight: 400;
      color: var(--color-value);

      &:not([title='']) {
        cursor: copy;
      }
    }
  }
}
`;

CitFacts.template = html`
<div itemize="facts" item-tag="cit-fact" ${{onclick: 'onFactClick'}}>
  <template><span>{{name}}</span><b ${{textContent: 'text', '@title': 'value'}}></b></template>
</div>
`;

CitFacts.reg('cit-facts');
