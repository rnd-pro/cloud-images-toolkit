import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<button line ref="button" command="toggle-popover" title="List of files">
  <div>{{text}} <b>{{count}}</b></div>
  <div bar ref="bar" ${{'@hidden': '!isActive'}}></div>
  <div error ${{'@hidden': '!errorText'}}>{{errorText}}</div>
  ${icon('keyboard_arrow_down', true)}
</button>

<div list popover ref="list" ${{ontoggle: 'onToggle'}}>
  <div actions>
    <div>Activity</div>
    <button ${{'@hidden': '!errorText', onclick: 'onRetry'}}>Retry failed</button>
    <button ${{'@hidden': '!clearText', onclick: 'onClear'}}>{{clearText}}</button>
  </div>
  <div rows>
    <div itemize="rows" item-tag="cit-activity-row">
      <template>
        <img loading="lazy" decoding="async" alt="" ${{src: 'thumb'}}>
        <div info ${{'@title': 'path'}}>
          <div>{{name}} <small>{{place}}</small></div>
          <div error ${{'@hidden': '!error', '@title': 'error'}}>{{error}}</div>
        </div>
        <div state ${{'@hidden': 'isFailed', '@running': 'isRunning'}}>
          {{stateText}}<span class="material-symbols-outlined">{{stateIcon}}</span>
        </div>
        <div ${{'@hidden': '!isFailed'}}>
          <button round title="Retry" ${{onclick: '^onRowRetry'}}>${icon('refresh')}</button>
          <button round title="Delete the file" ${{'@hidden': '!canDelete', onclick: '^onRowDelete'}}>${icon('delete')}</button>
        </div>
      </template>
    </div>
    <div more ${{'@hidden': '!moreText'}}>{{moreText}}</div>
  </div>
</div>
`;
