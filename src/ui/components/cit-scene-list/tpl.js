import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<header>Scenes <b>{{count}}</b></header>
<div list ${{ondragover: 'onDragOver', ondragleave: 'onDragLeave', ondrop: 'onDrop', ondragend: 'onDragEnd'}}>
  <div itemize="rows" item-tag="cit-scene-row" ${{onclick: 'onRowClick', ondragstart: 'onDragStart'}}>
    <template>
      <div row draggable="true" ${{'@current': 'isCurrent', '@broken': 'isBroken', '@title': 'name'}}>
        <div picture>
          <cit-preview ${{'@hidden': '!hasPicture', '$.size': 'size', '$.content': 'pictures'}}></cit-preview>
          <span class="material-symbols-outlined">{{icon}}</span>
        </div>
        <div text><span>{{name}}</span><small>{{type}}</small></div>
        <small>{{note}}</small>
      </div>
    </template>
  </div>
  <div mark ref="mark" hidden></div>
</div>
<button ${{'@hidden': '^isTestRun', onclick: '^onScenePickerOpen'}}>${icon('add')}Add scenes</button>
`;
