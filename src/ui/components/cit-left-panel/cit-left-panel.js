import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export class CitLeftPanel extends Symbiote {
  curr = null;
  treeIcon = '';
  hasFolders = false;

  selectProfilePopup() {
    this.$['APP/collectionProfilesActive'] = true;
  }

  renderCallback() {
    this.sub('^current', (val) => {
      this.$.curr = val;
    });
    this.sub('^folderTree', (val) => {
      this.$.hasFolders = val?.folders.length > 0;
    });
    this.sub('^isTreeFolded', (val) => {
      this.$.treeIcon = val ? 'left_panel_open' : 'left_panel_close';
    });
  }
}

CitLeftPanel.rootStyles = css`
cit-left-panel {
  display: contents;
  img {
    margin-bottom: var(--gap-mid);
    background-color: rgba(255, 254, 175, 1);
    border-radius: 3px;
    padding: 2px;
    cursor: pointer;
    transition: background-color .3s;
    &:hover {
      background-color: rgba(255, 255, 255, 0.8);
    }
  }
}
`;

CitLeftPanel.template = html`
<img 
  src="/static/logo.svg"
  ${{onclick: 'selectProfilePopup'}}
  title="Select Collection Profile"
  width="32" height="32">

<cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
  <div ui-ctx="images">
    <button round
      ${{'@disabled': '!hasFolders', onclick: '^onTreeToggle'}}
      title="Folders">
      <span class="material-symbols-outlined">{{treeIcon}}</span>
    </button>
  </div>
  <div ui-ctx="images ims">
    <button round
      ${{onclick: '^scrollTop'}}
      title="Scroll to Top">${icon('arrow_upward')}</button>
    <button round current
      ${{'@disabled': '!curr', onclick: '^scrollToCurrent'}}
      title="Go to Current Item">${icon('flag')}</button>
    <button round
      ${{onclick: '^scrollBottom'}}
      title="Scroll to Bottom">${icon('arrow_downward')}</button>
    <button round invert-bg
      ${{onclick: '^onInvertBg'}}
      title="Invert Tile Background">${icon('contrast')}</button>
    <button round warning
      ${{'@disabled': '!curr', onclick: '^clearCurrent'}}
      title="Clear Current Item">${icon('variable_remove')}</button>
    <button round
      ${{onclick: '^reloadData'}}
      title="Reload Data">${icon('refresh')}</button>
  </div>
</cit-ui-ctx>
<div style="flex-grow: 1;"></div>
<button round disabled 
  ${{'style.color': '^wsStatusColor', '@title': '^wsStatus'}}>
  <span class="material-symbols-outlined">{{^wsStatusIcon}}</span>
</button>
`;

CitLeftPanel.reg('cit-left-panel');