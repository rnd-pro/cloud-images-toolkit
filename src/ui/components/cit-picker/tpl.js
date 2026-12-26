import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

/**
 * @param {string} title - the name of the target is after it
 * @param {string} source - of `cit-view-bar`
 */
export let getPickerTemplate = (title, source) => html`
<dialog window ref="dialog" ${{onclose: 'onClose', onkeydown: 'onKey'}}>
  <header>
    <div>${title} <b>{{name}}</b></div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div>
    <cit-view-bar source="${source}"></cit-view-bar>
    <div scroller tabindex="-1" autofocus ref="scroller">
      <div empty-state ${{'@hidden': 'hasItems'}}>
        <div title>Nothing found</div>
      </div>
      <cit-image-grid ${{'@hidden': '!hasItems'}}></cit-image-grid>
    </div>
  </div>
  <footer>
    <button ${{onclick: 'onCancel'}}>Cancel</button>
    <button accent ${{'@disabled': '!hasSelection', onclick: 'onAddClick'}}>{{addText}}</button>
  </footer>
</dialog>
`;
