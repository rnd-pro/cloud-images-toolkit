import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<dialog window ref="dialog" ${{oncancel: 'onEscape', onclose: 'onClose'}}>
  <header>
    <div>Suggested texts for <b>{{subject}}</b></div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div>
    <label all>
      <input type="checkbox" ${{'@disabled': '!hasReady', checked: 'areAllChosen', onchange: 'onAllChange'}}>All
    </label>
    <div itemize="rows" item-tag="cit-suggest-row" ${{onchange: 'onRowChange', oninput: 'onRowInput'}}>
      <template>
        <label>
          <input type="checkbox" ${{'@disabled': '!isReady', checked: 'isChosen'}}>
          <cit-preview ${{'$.size': 'size', '$.content': 'content'}}></cit-preview>
        </label>
        <div info>
          <div name>{{name}}</div>
          <div state ${{textContent: 'stateText'}}></div>
          <div error ${{textContent: 'error'}}></div>
          <textarea rows="1" placeholder="Description" ${{'@hidden': '!isReady', value: 'alt'}}></textarea>
          <div tags ${{'@hidden': '!isReady'}}>
            <cit-tags ${{'$.tags': 'tags', '$.onRemove': '^onTagRemove'}}></cit-tags>
          </div>
          <div ${{'@hidden': '!oldAlt'}}>Now <b>{{oldAlt}}</b></div>
          <div ${{'@hidden': '!oldTags'}}>Has tags <b>{{oldTags}}</b></div>
        </div>
      </template>
    </div>
  </div>
  <footer>
    <div>{{note}}</div>
    <button ${{'@hidden': '!canAskAgain', onclick: 'onAskAgain'}}>${icon('refresh')}Try again</button>
    <button ${{onclick: 'onCancel'}}>{{cancelText}}</button>
    <button accent ${{'@disabled': '!canSave', onclick: 'onSave'}}>{{saveText}}</button>
  </footer>
</dialog>
`;
