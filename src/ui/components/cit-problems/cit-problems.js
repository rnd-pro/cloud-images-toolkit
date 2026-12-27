import Symbiote, { html } from '@symbiotejs/symbiote';
import { getPlural } from '../../../iso/getCountText.js';
import { getItemName } from '../../library.js';
import './cit-problem-group.js';
import { styles } from './css.js';

/** Result of the last check: images grouped by their problems */
export class CitProblems extends Symbiote {

  init$ = {
    isChecking: false,
    checkingText: '',
    progressText: '',
    icon: '',
    title: '',
    text: '',
    canCheck: false,
    /** @type {{ count: number, reason: string }[]} */
    notChecked: [],
    /** @type {import('../../problemGroups.js').ProblemGroup[]} */
    groups: [],
  };

  /** @returns {{ icon: string, title: string, text: string, canCheck?: boolean } | null} what is shown instead of the groups */
  #getEmptyState() {
    /** @type {CollectionReport} */
    let report = this.$['^report'];
    if (!report) {
      return {
        icon: 'fact_check',
        title: 'Not checked yet',
        text: '',
        canCheck: true,
      };
    }
    if (report.error) {
      return {
        icon: 'error',
        title: 'The collection can not be checked',
        text: report.error,
      };
    }
    let hasProblems = this.$.groups.length > 0 || this.$.notChecked.length > 0;
    return hasProblems ? null : {
      icon: 'check',
      title: 'No problems',
      text: `${report.service ? 'Videos' : 'Images'}: ${report.imagesCount}`,
    };
  }

  #update = () => {
    let progress = this.$['^checkProgress'];
    this.$.isChecking = Boolean(progress);
    this.$.checkingText = `Checking the ${getPlural(getItemName(this.$['^libraryId']))}`;
    if (progress) {
      let { done, total } = progress;
      this.$.progressText = total ? `Checked ${done} of ${total}` : 'Reading local files';
      this.ref.bar.style.setProperty('--progress', `${total && done / total * 100}%`);
    }
    this.$.groups = progress ? [] : this.$['^problemGroups'];
    this.$.notChecked = progress ? [] : Object.entries(this.$['^report']?.notChecked || {}).map(([reason, count]) => ({
      count,
      reason,
    }));
    let { icon = '', title = '', text = '', canCheck = false } = !progress && this.#getEmptyState() || {};
    this.$.icon = icon;
    this.$.title = title;
    this.$.text = text;
    this.$.canCheck = canCheck;
  };

  renderCallback() {
    ['^checkProgress', '^report', '^problemGroups'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.#update();
  }
}

CitProblems.rootStyles = styles;
CitProblems.template = html`
<div empty-state ${{'@hidden': '!isChecking'}}>
  <div title>{{checkingText}}</div>
  <div bar ref="bar"></div>
  <div sub>{{progressText}}</div>
</div>
<div empty-state ${{'@hidden': '!title'}}>
  <span class="material-symbols-outlined">{{icon}}</span>
  <div title>{{title}}</div>
  <div sub>{{text}}</div>
  <button ${{'@hidden': '!canCheck', onclick: '^onCheck'}}>Check</button>
</div>
<div itemize="notChecked" item-tag="cit-not-checked">
  <template><span>Not checked</span> <b>{{count}}</b> <small>{{reason}}</small></template>
</div>
<div itemize="groups" item-tag="cit-problem-group"></div>
`;

CitProblems.reg('cit-problems');
