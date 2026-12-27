import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

/** Offers to move the videos of the previous service, and then to update the widgets with them */
export class CitMoveBar extends Symbiote {}

CitMoveBar.rootStyles = css`
cit-move-bar {
  display: grid;
  gap: var(--gap-min);
  padding: var(--gap-mid) var(--gap-mid) 0;
  color: var(--color-text);

  &[hidden],
  &:not(:has(> :not([hidden]))) {
    display: none;
  }

  > div {
    display: grid;
    grid-template-columns: var(--icon-size-min) minmax(0, 1fr) min-content;
    align-items: center;
    gap: var(--gap-mid);
    min-height: 36px;
    padding: 2px 2px 2px var(--gap-mid);
    background-color: var(--bg-shade);
    border-radius: var(--radius-mid);
    line-height: 18px;

    &[hidden] {
      display: none;
    }

    > .material-symbols-outlined {
      font-size: var(--icon-size-min);
      color: var(--color-quiet);
    }
  }
}
`;

CitMoveBar.template = html`
<div ${{'@hidden': '!^moveText'}}>
  ${icon('movie')}
  <span>{{^moveText}}</span>
  <button ${{'@hidden': '!^canMove', onclick: '^onAllMove'}}>${icon('upload')}Move</button>
</div>
<div ${{'@hidden': '!^movedWidgetsText'}}>
  ${icon('animated_images')}
  <span>{{^movedWidgetsText}}</span>
  <button ${{onclick: '^onMovedWidgetsUpdate'}}>${icon('refresh')}Update</button>
</div>
`;

CitMoveBar.reg('cit-move-bar');
