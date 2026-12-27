import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { itemizeProcessor } from '@symbiotejs/symbiote/core/itemizeProcessor.js';
import { itemizeProcessor as keyedItemizeProcessor } from '@symbiotejs/symbiote/core/itemizeProcessor-keyed.js';
import { AI_SERVICES } from '../../../iso/aiServices.js';
import { icon } from '../../icon.js';
import './cit-ai-group.js';

const SERVICE_NAMES = new Intl.ListFormat('en', {
  type: 'disjunction',
}).format(Object.values(AI_SERVICES).map(({ name }) => name));

/** History of the requests with their pictures, new ones first */
export class AiResults extends Symbiote {

  init$ = {
    isEmpty: false,
  };

  constructor() {
    super();
    // A new request must not move the pictures of the others to other elements
    this.templateProcessors.delete(itemizeProcessor);
    this.templateProcessors = new Set([keyedItemizeProcessor, ...this.templateProcessors]);
  }

  renderCallback() {
    ['^hasItems', '^needsAiService'].forEach((name) => {
      this.sub(name, () => {
        this.$.isEmpty = !this.$['^hasItems'] && !this.$['^needsAiService'];
      });
    });
  }
}

AiResults.rootStyles = css`
cit-ai-results {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-bottom: var(--gap-mid);

  > [empty-state] {
    flex: 1;
  }

  cit-ai-group {
    display: block;

    cit-image-grid > div {
      left: 14px;
      justify-content: start;
    }

    > header {
      display: flex;
      align-items: flex-start;
      gap: var(--gap-min);
      padding: 14px 14px 0;

      > div {
        display: grid;
        gap: 2px;
        flex: 1;
        min-width: 0;
        margin-right: var(--gap-mid);
      }

      [prompt] {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        line-height: 18px;
        overflow-wrap: anywhere;
      }

      small {
        color: var(--color-quiet);
        font-size: var(--text-min);
        line-height: 16px;
        overflow-wrap: anywhere;

        &[error] {
          color: var(--color-warning);
        }

        &[hidden] {
          display: none;
        }
      }

      button {
        height: var(--ui-size-min);
        background-color: var(--bg-panel);

        &:not([round]):hover {
          background-color: var(--color-2);
        }

        &[round] {
          width: var(--ui-size-min);
          height: var(--ui-size-min);

          span {
            font-size: var(--icon-size-min);
          }
        }

        &[hidden] {
          display: none;
        }
      }
    }
  }
}
`;

AiResults.template = html`
<div empty-state ${{'@hidden': '!^needsAiService'}}>
  ${icon('robot')}
  <div title>This collection does not use AI</div>
  <div sub>Choose a service in the settings: ${SERVICE_NAMES}. It makes new images from a text and from your images</div>
  <button ${{onclick: '^onAiSettingsOpen'}}>Open settings</button>
</div>
<div empty-state ${{'@hidden': '!isEmpty'}}>
  ${icon('robot')}
  <div title>{{^emptyTitle}}</div>
  <div sub>{{^emptyText}}</div>
  <button ${{'@hidden': '!^isFiltered', onclick: '^onFilterReset'}}>Clear search</button>
</div>
<div itemize="^aiGroups" item-tag="cit-ai-group"></div>
`;

AiResults.reg('cit-ai-results');
