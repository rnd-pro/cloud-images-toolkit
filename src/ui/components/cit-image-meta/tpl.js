import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<textarea rows="1" ref="alt"
  ${{'@disabled': 'isAsking', '@placeholder': 'altPlaceholder', oninput: 'onAltInput', onchange: 'onAltChange', onkeydown: 'onFieldKey'}}></textarea>
<div tags>
  <cit-tags ${{'$.tags': 'tags', '$.onAdd': 'onTagAdd', '$.onRemove': 'onTagRemove'}}></cit-tags>
  <input type="text" placeholder="Add tag" ref="tag" ${{onchange: 'onTagInput', onkeydown: 'onFieldKey'}}>
  <datalist ref="knownTags"></datalist>
</div>
<div suggested ${{'@hidden': '!isSuggested'}}>Suggested, not saved</div>
<div controls>
  <button title="The AI service gets the picture and the tags of the collection" ${{'@hidden': '!canSuggest', '@disabled': 'isAsking', onclick: 'onSuggest'}}>${icon('robot')}{{suggestText}}</button>
  <button ${{'@hidden': '!isMany', '@disabled': '!hasChanges', onclick: 'onApply'}}>${icon('save')}Apply to selection</button>
  <button ${{'@hidden': '!isSuggested', onclick: 'onDiscard'}}>${icon('close')}Discard</button>
  <button ${{'@hidden': '!isSuggested', onclick: 'onApply'}}>${icon('save')}Save</button>
</div>
`;
