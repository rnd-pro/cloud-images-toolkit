import Symbiote, { html } from '@symbiotejs/symbiote';
import '../cit-image-grid/cit-image-grid.js';

/** Images with one problem and the buttons that fix it. The grid takes the images from here */
export class ProblemGroup extends Symbiote {

  init$ = {
    id: '',
    name: '',
    text: '',
    count: 0,
    /** @type {import('../../getGridItems.js').GridItem[]} */
    gridItems: [],
    fixIcon: '',
    fixText: '',
    removeText: '',
    isBusy: false,

    onFix: () => {
      this.$['^onProblemsFix'](this.$.id);
    },

    onRemove: () => {
      this.$['^onProblemsRemove'](this.$.id);
    },
  };
}

ProblemGroup.template = html`
<header>
  <span>{{name}}</span>
  <b>{{count}}</b>
  <small>{{text}}</small>
  <button ${{'@hidden': '!removeText', '@disabled': 'isBusy', onclick: 'onRemove'}}>
    <span class="material-symbols-outlined">delete</span>{{removeText}}
  </button>
  <button ${{'@hidden': '!fixText', '@disabled': 'isBusy', onclick: 'onFix'}}>
    <span class="material-symbols-outlined">{{fixIcon}}</span>{{fixText}}
  </button>
</header>
<cit-image-grid></cit-image-grid>
`;

ProblemGroup.reg('cit-problem-group');
