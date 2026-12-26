import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<header>Scenes <b>{{count}}</b></header>
<div list ${{ondragover: 'onDragOver', ondragleave: 'onDragLeave', ondrop: 'onDrop', ondragend: 'onDragEnd'}}>
  <div itemize="rows" item-tag="cit-scene-row" ${{onclick: 'onRowClick', ondragstart: 'onDragStart'}}>
    <template>
      <div row draggable="true" ${{'@current': 'isCurrent', '@title': 'name'}}>
        <cit-scene-picture ${{'$.size': 'size', '$.icon': 'icon', '$.isBroken': 'isBroken', '$.pictures': 'pictures'}}></cit-scene-picture>
        <div text><span>{{name}}</span><small>{{type}}</small></div>
        <div side><small>{{note}}</small><span class="material-symbols-outlined" ${{'@hidden': '!isMarked'}}>error</span></div>
      </div>
    </template>
  </div>
  <div mark ref="mark" hidden></div>
</div>
<button ${{'@hidden': '^isTestRun', onclick: '^onScenePickerOpen'}}>${icon('add')}Add scenes</button>
`;
