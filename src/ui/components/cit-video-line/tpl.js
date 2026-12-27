import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<div strip ${{'@hidden': 'isHidden'}}>
  <div note ${{'@hidden': '!^videoNote'}}>{{^videoNote}}</div>
  <div player ${{'@hidden': '!^videoFile'}}>
    <button round title="Previous frame, with Shift one second" step="-1" ${{onclick: 'onStep'}}>${icon('skip_previous')}</button>
    <button round title="Play" ${{onclick: '^onVideoPlay'}}><span class="material-symbols-outlined">{{playIcon}}</span></button>
    <button round title="Next frame, with Shift one second" step="1" ${{onclick: 'onStep'}}>${icon('skip_next')}</button>
    <span>Time <b>{{time}}</b> of {{length}}</span>
    <button round title="Subtitles" ${{'@hidden': '!^canShowSubtitles', '@shown': '!!^shownLanguage', onclick: '^onSubtitlesToggle'}}>${icon('subtitles')}</button>
    <button round title="Sound" ${{onclick: '^onSoundToggle'}}><span class="material-symbols-outlined">{{soundIcon}}</span></button>
  </div>
  <div line ref="line" ${{'@hidden': '!^videoFile', '@with-subtitles': 'hasSubtitleMarks', onpointerdown: 'onLineDown', onpointermove: 'onLineMove'}}>
    <div marks itemize="marks" item-tag="cit-time-mark">
      <template><span ${{'style.left': 'left'}}>{{text}}</span></template>
    </div>
    <canvas ref="film"></canvas>
    <div subtitles itemize="subtitleMarks" item-tag="cit-subtitle-mark">
      <template><span ${{title: 'text', 'style.left': 'left', 'style.width': 'width'}}></span></template>
    </div>
    <button flag ${{'@hidden': '!hasFlag', '@title': 'flagTitle', onclick: 'onFlagClick'}}>${icon('flag')}</button>
    <div playhead></div>
  </div>
</div>
`;
