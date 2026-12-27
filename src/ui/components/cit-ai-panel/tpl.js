import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<details toolbar block="ai-request">
  <summary>Request</summary>
  <textarea placeholder="What should the picture show?" ref="prompt" ${{oninput: 'onPromptInput'}}></textarea>
  <div references>
    <div itemize="references" item-tag="cit-ai-reference" ${{onclick: 'onReferenceClick'}}>
      <template>
        <cit-preview ${{'$.size': 'size', '$.content': 'content', '@title': 'id'}}></cit-preview>
        <button round title="Remove">${icon('close')}</button>
      </template>
    </div>
    <button title="Add images as references" ${{onclick: '^onAiReferencesPick'}}>${icon('add')}</button>
  </div>
  <cit-setting-list ${{'$.settings': 'settings', '$.onChange': 'onSetting'}}></cit-setting-list>
  <div problem ${{'@hidden': '!problem'}}>
    <div error>{{problem}}</div>
    <button ${{onclick: '^reloadData'}}>${icon('refresh')}Check again</button>
  </div>
  <div start>
    <span note>{{price}}</span>
    <button accent ${{'@disabled': '!canStart', onclick: '^onAiStart'}}>Generate</button>
  </div>
</details>

<details toolbar block="ai-selected" ${{'@hidden': '!hasSelection'}}>
  <summary>Selected<b>{{subject}}</b></summary>
  <cit-navigator ${{'@hidden': '!hasPreview', '@openable': '!^openedId', '$.content': 'previewContent', onclick: '^onSelectionOpen'}}></cit-navigator>
  <div thumbs itemize="thumbs" item-tag="cit-preview" ${{'@hidden': '!hasThumbs'}}></div>
  <div error ${{'@hidden': '!error'}}>{{error}}</div>
  <cit-facts ${{'@hidden': '!hasFacts', '$.facts': 'facts'}}></cit-facts>
  <button ${{'@hidden': '!hasReady', onclick: '^onAiSave'}}>${icon('save')}Save to collection</button>
  <div controls grow>
    <button ${{'@hidden': '!hasReady', onclick: '^onAiReferencesAdd'}}>${icon('add')}Use as reference</button>
    <button ${{onclick: '^onAiDelete'}}>${icon('delete')}Delete</button>
  </div>
</details>
`;
