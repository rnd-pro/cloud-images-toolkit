import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { WsClient } from '../../WsClient.js';
import { icon } from '../../icon.js';

const WS_STATUSES = {
  connecting: {
    icon: 'sync',
    color: 'var(--color-4)',
  },
  connected: {
    icon: 'wifi',
    color: 'var(--color-current)',
  },
  disconnected: {
    icon: 'wifi_off',
    color: '#f00',
  },
};

export class CitLeftPanel extends Symbiote {
  curr = null;
  treeIcon = '';
  hasFolders = false;
  wsStatus = 'connecting';
  wsStatusIcon = WS_STATUSES.connecting.icon;
  wsStatusColor = WS_STATUSES.connecting.color;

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
    WsClient.onStatus((status) => {
      let { icon, color } = WS_STATUSES[status];
      this.$.wsStatus = status;
      this.$.wsStatusIcon = icon;
      this.$.wsStatusColor = color;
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

  button[text] {
    padding: 0;
    font-size: var(--text-min);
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
  <div ui-ctx="images" ${{'@hidden': '!^openedId'}}>
    <button round
      ${{onclick: '^onZoomOut'}}
      title="Zoom Out">${icon('zoom_out')}</button>
    <button round text
      ${{onclick: '^onZoomToFit'}}
      title="Fit to Window">Fit</button>
    <button round
      ${{onclick: '^onZoomIn'}}
      title="Zoom In">${icon('zoom_in')}</button>
    <button round text
      ${{onclick: '^onZoomToActualSize'}}
      title="Actual Size">1:1</button>
    <button round
      ${{onclick: '^onTabOpen'}}
      title="Open in a New Tab">${icon('open_in_new')}</button>
  </div>
  <div ui-ctx="images" ${{'@hidden': '!!^openedId'}}>
    <button round
      ${{'@disabled': '!hasFolders', onclick: '^onTreeToggle'}}
      title="Folders">
      <span class="material-symbols-outlined">{{treeIcon}}</span>
    </button>
  </div>
  <div ui-ctx="ims">
    <button round
      ${{onclick: '^onInvertBg'}}
      title="Invert Tile Background">${icon('contrast')}</button>
  </div>
  <div ui-ctx="images ims" ${{'@hidden': '!!^openedId'}}>
    <button round
      ${{onclick: '^scrollTop'}}
      title="Scroll to Top">${icon('arrow_upward')}</button>
  </div>
  <div ui-ctx="images" ${{'@hidden': '!!^openedId'}}>
    <button round
      ${{'@disabled': '!^hasSelection', onclick: '^scrollToSelection'}}
      title="Go to Selection">${icon('flag')}</button>
  </div>
  <div ui-ctx="ims">
    <button round current
      ${{'@disabled': '!curr', onclick: '^scrollToCurrent'}}
      title="Go to Current Item">${icon('flag')}</button>
  </div>
  <div ui-ctx="images ims" ${{'@hidden': '!!^openedId'}}>
    <button round
      ${{onclick: '^scrollBottom'}}
      title="Scroll to Bottom">${icon('arrow_downward')}</button>
  </div>
  <div ui-ctx="ims">
    <button round warning
      ${{'@disabled': '!curr', onclick: '^clearCurrent'}}
      title="Clear Current Item">${icon('variable_remove')}</button>
  </div>
  <div ui-ctx="images ims" ${{'@hidden': '!!^openedId'}}>
    <button round
      ${{onclick: '^reloadData'}}
      title="Reload Data">${icon('refresh')}</button>
  </div>
</cit-ui-ctx>
<div style="flex-grow: 1;"></div>
<button round disabled 
  ${{'style.color': 'wsStatusColor', '@title': 'wsStatus'}}>
  <span class="material-symbols-outlined">{{wsStatusIcon}}</span>
</button>
`;

CitLeftPanel.reg('cit-left-panel');