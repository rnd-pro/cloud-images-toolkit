import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<dialog window ref="dialog" ${{'@one': 'isOne', oncancel: 'onEscape', onclose: 'onClose'}}>
  <header>
    <div>Paste the edits of <b>{{name}}</b> to <b>{{target}}</b></div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div>
    <div parts itemize="parts" item-tag="cit-edit-part" ${{'@inert': 'isLocked', onchange: 'onPartChange'}}>
      <template>
        <label><input type="checkbox" ${{checked: 'isChosen'}}>{{name}}</label>
      </template>
    </div>
    <div scroller>
      <cit-image-grid></cit-image-grid>
    </div>
  </div>
  <footer>
    <div ${{textContent: 'note'}}></div>
    <button ${{onclick: 'onCancel'}}>{{cancelText}}</button>
    <button accent autofocus ${{'@disabled': '!canSave', onclick: 'onSave'}}>{{saveText}}</button>
  </footer>
</dialog>
`;
