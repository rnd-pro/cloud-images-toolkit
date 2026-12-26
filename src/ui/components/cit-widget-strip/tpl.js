import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<div strip ${{'@hidden': '!hasImages', '@captions': 'hasCaptions'}}>
  <header>
    <span>Images <b>{{count}}</b></span>
    <button round title="Sort by name" ${{'@disabled': '!canSort', onclick: 'onSort'}}>${icon('sort')}</button>
    <button round title="Remove from the widget" ${{'@disabled': '!hasSelection', onclick: 'onRemove'}}>${icon('delete')}</button>
  </header>
  <div line ${{ondragover: 'onDragOver', ondrop: 'onDrop', ondragend: 'onDragEnd'}}>
    <div cards itemize="cards" item-tag="cit-widget-card" ${{onclick: 'onCardsClick', oninput: 'onCaptionInput', ondragstart: 'onDragStart'}}>
      <template>
        <div card ${{'@selected': 'isSelected'}}>
          <div picture draggable="true" ${{'@title': 'hint'}}>
            <cit-preview ${{'$.size': 'size', '$.content': 'pictures'}}></cit-preview>
            <small>{{number}}</small>
          </div>
          <input type="text" placeholder="Caption" ${{value: 'caption'}}>
        </div>
      </template>
    </div>
    <button title="Add images" ${{onclick: '^onWidgetPickerOpen'}}>${icon('add')}</button>
    <div mark ref="mark" hidden></div>
  </div>
</div>
`;
