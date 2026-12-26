import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<div timeline ${{'@hidden': 'isHidden'}}>
  <div player>
    <button round title="Previous image" step="-1" ${{onclick: 'onStep'}}>${icon('skip_previous')}</button>
    <button round title="Play" ${{onclick: '^onPlay'}}><span class="material-symbols-outlined">{{playIcon}}</span></button>
    <button round title="Next image" step="1" ${{onclick: 'onStep'}}>${icon('skip_next')}</button>
    <span>Image <b>{{current}}</b> of {{total}}</span>
  </div>
  <div ref="line">
    <div track ref="track" ${{'@film': 'isFilm', onpointerdown: 'onTrackDown', onpointermove: 'onTrackMove'}}>
      <div frames itemize="frames" item-tag="cit-preview"></div>
      <cit-preview current ${{'@hidden': '!current', '$.size': 'currentSize', '$.content': 'currentContent'}}></cit-preview>
    </div>
  </div>
</div>
`;
