import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<dialog window ref="dialog" ${{onclose: 'onClose'}}>
  <header>
    <div>{{caption}} <b>{{folderName}}</b></div>
    <button round title="Close" ${{onclick: 'onCancel'}}>${icon('close')}</button>
  </header>
  <div itemize="rows" item-tag="cit-replace-row" ${{onchange: 'onRowChange'}}>
    <template>
      <label ${{'@skipped': 'isSkipped'}}>
        <input type="checkbox" checked>
        <cit-preview ${{'$.size': 'size', '$.content': 'content'}}></cit-preview>
        ${icon('arrow_forward')}
        <div picture>
          <img loading="lazy" decoding="async" alt="" ${{src: 'picture', onload: '^onPictureLoad'}}>
        </div>
        <div info>
          <div name>{{name}}</div>
          <div>Now <b>{{oldFacts}}</b></div>
          <div>New <b>{{newFacts}}</b></div>
        </div>
      </label>
    </template>
  </div>
  <footer>
    <div>
      Descriptions and tags stay.<br>
      Published pages show the old version until their links are updated.
    </div>
    <button ${{'@disabled': '!hasFiles', onclick: 'onKeepBothClick'}}>Keep both</button>
    <button accent ${{'@disabled': '!hasFiles', onclick: 'onReplaceClick'}}>{{replaceText}}</button>
  </footer>
</dialog>
`;
