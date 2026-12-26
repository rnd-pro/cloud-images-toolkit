import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { getCountText } from '../../../iso/getCountText.js';
import { icon } from '../../icon.js';
import { getSceneItems } from '../../sceneItems.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import '../cit-scene-picture/cit-scene-picture.js';

/** Number of problems of the opened story in the status line, and the list above it */
export class StoryProblems extends Symbiote {

  init$ = {
    text: '',
    rows: [],

    onToggle: (/** @type {ToggleEvent} */ e) => {
      this.toggleAttribute('opened', e.newState === 'open');
      this.#update();
    },

    onRowClick: ({ target }) => {
      let row = target.closest('cit-story-problem');
      if (!row) {
        return;
      }
      this.ref.list.hidePopover();
      this.$['^onProblemOpen'](row.$.problem);
      if (target.closest('button')) {
        this.$['^onSceneWidgetChoose']();
      }
    },
  };

  #update = () => {
    /** @type {StoryProblem[]} */
    let problems = this.$['^isStoryShown'] && !this.$['^isTestRun'] ? this.$['^storyProblems'] : [];
    this.toggleAttribute('hidden', !problems.length);
    if (!problems.length) {
      this.ref.list.hidePopover();
      return;
    }
    this.$.text = getCountText(problems.length, 'problem');
    if (!this.hasAttribute('opened')) {
      return;
    }
    let items = getSceneItems(this.$['^story'], {
      widgets: this.$['^widgets'],
      pathsById: this.$['^pathsById'],
      problems,
      sceneId: '',
    });
    this.$.rows = problems.map((problem) => ({
      ...items.find(({ id }) => id === problem.sceneId),
      size: PREVIEW_SIZE,
      problem,
      text: problem.text,
      canChooseWidget: problem.type === 'widget',
    }));
  };

  renderCallback() {
    this.ref.button.commandForElement = this.ref.list;
    ['^storyProblems', '^isStoryShown', '^isTestRun', '^pathsById'].forEach((name) => {
      this.sub(name, this.#update);
    });
  }
}

StoryProblems.rootStyles = css`
cit-story-problems {
  display: block;
  color: var(--color-warning);

  &[hidden] {
    display: none;
  }

  [list] {
    position-area: block-start span-inline-end;
  }

  cit-story-problem {
    display: grid;
    grid-template-columns: 42px minmax(0, 1fr) auto;
    gap: var(--gap-mid);
    align-items: center;
    padding: 6px;
    cursor: pointer;

    & + & {
      border-top: var(--edge-light);
    }

    &:hover {
      background-color: rgba(255, 255, 255, .05);
    }

    cit-scene-picture {
      height: 32px;
    }

    button {
      height: var(--ui-size-min);
      background-color: var(--bg-panel);
    }
  }
}
`;

StoryProblems.template = html`
<button line ref="button" command="toggle-popover">{{text}}${icon('keyboard_arrow_down', true)}</button>

<div list popover ref="list" ${{ontoggle: 'onToggle'}}>
  <div actions>
    <div>Problems</div>
  </div>
  <div rows itemize="rows" item-tag="cit-story-problem" ${{onclick: 'onRowClick'}}>
    <template>
      <cit-scene-picture ${{'$.size': 'size', '$.icon': 'icon', '$.isBroken': 'isBroken', '$.pictures': 'pictures'}}></cit-scene-picture>
      <div>
        <div>{{name}}</div>
        <div error>{{text}}</div>
      </div>
      <button ${{'@hidden': '!canChooseWidget'}}>Choose widget</button>
    </template>
  </div>
</div>
`;

StoryProblems.reg('cit-story-problems');
