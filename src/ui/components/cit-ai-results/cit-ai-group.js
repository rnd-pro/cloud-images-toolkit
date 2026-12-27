import Symbiote, { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import '../cit-image-grid/cit-image-grid.js';

/** The pictures of one request. The grid takes them from here */
export class AiGroup extends Symbiote {

  init$ = {
    id: '',
    prompt: '',
    info: '',
    error: '',
    isRunning: false,
    /** @type {import('../../getGridItems.js').GridItem[]} */
    gridItems: [],

    onStop: () => {
      this.$['^onAiStop'](this.$.id);
    },

    onUseAgain: () => {
      this.$['^onAiUseAgain'](this.$.id);
    },

    onDelete: () => {
      this.$['^onAiRequestDelete'](this.$.id);
    },
  };
}

AiGroup.template = html`
<header>
  <div>
    <div prompt ${{textContent: 'prompt', '@title': 'prompt'}}></div>
    <small>{{info}}</small>
    <small error ${{'@hidden': '!error'}}>{{error}}</small>
  </div>
  <button title="The service can still charge you for the pictures" ${{'@hidden': '!isRunning', onclick: 'onStop'}}>${icon('stop')}Stop</button>
  <button title="Put the prompt, references and settings into the request" ${{onclick: 'onUseAgain'}}>${icon('refresh')}Use again</button>
  <button round title="Delete the request with its pictures" ${{onclick: 'onDelete'}}>${icon('delete')}</button>
</header>
<cit-image-grid></cit-image-grid>
`;

AiGroup.reg('cit-ai-group');
