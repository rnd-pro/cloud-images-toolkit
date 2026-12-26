import Symbiote, { html } from '@symbiotejs/symbiote';
import '../cit-image-grid/cit-image-grid.js';

/** Images with one problem and the button that fixes it. The grid takes the images from here */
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
    isBusy: false,

    onFix: () => {
      this.$['^onProblemsFix'](this.$.id);
    },
  };
}

ProblemGroup.template = html`
<header>
  <span>{{name}}</span>
  <b>{{count}}</b>
  <small>{{text}}</small>
  <button ${{'@hidden': '!fixText', '@disabled': 'isBusy', onclick: 'onFix'}}>
    <span class="material-symbols-outlined">{{fixIcon}}</span>{{fixText}}
  </button>
</header>
<cit-image-grid></cit-image-grid>
`;

ProblemGroup.reg('cit-problem-group');
