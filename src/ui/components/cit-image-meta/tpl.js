import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<textarea rows="1" ref="alt"
  ${{'@placeholder': 'altPlaceholder', oninput: 'onAltInput', onchange: 'onAltChange', onkeydown: 'onFieldKey'}}></textarea>
<div tags>
  <div itemize="tags" item-tag="cit-tag" ${{onclick: 'onTagsClick'}}>
    <template>
      <button add title="Add to all" ${{'@disabled': '!hint'}}>{{name}}<small>{{hint}}</small></button>
      <button remove title="Remove">${icon('close')}</button>
    </template>
  </div>
  <input type="text" placeholder="Add tag" list="cit-known-tags" ref="tag" ${{onchange: 'onTagInput', onkeydown: 'onFieldKey'}}>
  <datalist id="cit-known-tags" ref="knownTags"></datalist>
</div>
<button ${{'@hidden': '!isMany', '@disabled': '!hasChanges', onclick: 'onApply'}}>${icon('save')}Apply to selection</button>
`;
