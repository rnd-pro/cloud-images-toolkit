import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<div path>
  <button round ${{'@title': 'upTitle', '@disabled': 'isRoot', onclick: 'onUp'}}>${icon('arrow_upward')}</button>
  <div crumbs itemize="crumbs" item-tag="cit-crumb" ${{onclick: 'onCrumbClick'}}>
    <template><span ${{textContent: 'name', '@title': 'name'}}></span></template>
  </div>
  <button round title="New folder" ${{'@hidden': '!canAddFolder'}} ref="newFolderButton" command="toggle-popover">${icon('create_new_folder')}</button>
  <form menu popover ref="newFolder" ${{onsubmit: 'onNewFolder'}}>
    <input type="text" placeholder="New folder" autofocus ref="folderName">
  </form>
  <span note>{{status}}</span>
</div>

<div browsing ${{'@hidden': 'isItemOpen'}}>
  <div search>
    ${icon('search')}
    <input type="search" placeholder="Search" ref="search" ${{oninput: 'onSearch'}}>
  </div>

  <div tools>
    <cit-menu stay-open icon="filter_list" caption="Filter" ${{'@hidden': '!hasFilter', '$.items': 'filterItems', '$.isActive': 'isFilterActive', '$.onSelect': 'onFilterSelect'}}></cit-menu>
    <cit-menu icon="sort" caption="Sort" ${{'@hidden': '!hasSorting', '$.items': 'sortItems', '$.onSelect': 'onSortSelect'}}></cit-menu>
    <button round title="Select all" ${{onclick: '^selectAll'}}>${icon('library_add_check')}</button>
  </div>

  <input type="range" min="100" max="320" step="10" title="Tile size" ${{value: '^tileSize', oninput: 'onTileSize'}}>
</div>

<span zoom ${{'@hidden': '!^openedId', textContent: '^zoom'}}></span>

<div switch ${{'@hidden': '!canOpenMap'}}>
  <button ${{'@current': '!isMap', onclick: '^onMapClose'}}>Scene</button>
  <button ${{'@current': 'isMap', onclick: '^onMapOpen'}}>Map</button>
</div>

<button test-run ${{'@hidden': '!canTestRun', '@current': '^isTestRun', onclick: '^onTestRun'}}><span class="material-symbols-outlined">{{runIcon}}</span>{{runText}}</button>

<div grounds ${{'@hidden': 'isMap', onclick: 'onGroundClick'}}>
  <button ground="dark" title="Dark background"></button>
  <button ground="grey" title="Grey background"></button>
  <button ground="checker" title="Checkerboard"></button>
  <button ground="light" title="Light background"></button>
</div>
`;
