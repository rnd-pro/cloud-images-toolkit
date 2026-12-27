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
  treeIcon = '';
  sceneListIcon = '';
  hasFolders = false;
  canZoom = false;
  canAddSpot = false;
  canUndo = false;
  canRedo = false;
  canCompare = false;
  pageHint = '';
  wsStatus = 'connecting';
  wsStatusIcon = WS_STATUSES.connecting.icon;
  wsStatusColor = WS_STATUSES.connecting.color;

  onToolClick(e) {
    this.$['^onEditToolClick'](e.currentTarget.getAttribute('tool'));
  }

  renderCallback() {
    this.sub('^folderTree', (val) => {
      this.$.hasFolders = val?.folders.length > 0;
    });
    this.sub('^isTreeFolded', (val) => {
      this.$.treeIcon = val ? 'left_panel_open' : 'left_panel_close';
    });
    ['sceneId', 'isTestRun', 'canUndoStory', 'canRedoStory'].forEach((name) => {
      this.sub(`^${name}`, () => {
        // The visitor does not edit
        let isEditing = !this.$['^isTestRun'];
        this.$.canAddSpot = isEditing && Boolean(this.$['^sceneId']);
        this.$.canUndo = isEditing && this.$['^canUndoStory'];
        this.$.canRedo = isEditing && this.$['^canRedoStory'];
      });
    });
    ['openedId', 'isMapShown', 'isVideoShown', 'videoFile'].forEach((name) => {
      this.sub(`^${name}`, () => {
        this.$.canZoom = this.$['^isVideoShown'] ? Boolean(this.$['^videoFile']) : Boolean(this.$['^openedId']) || this.$['^isMapShown'];
      });
    });
    ['editTool', 'editPicture'].forEach((name) => {
      this.sub(`^${name}`, () => {
        let tool = this.$['^editTool'];
        this.$.canCompare = Boolean(this.$['^editPicture']) && tool !== 'crop';
        this.querySelectorAll('[tool]').forEach((el) => {
          el.toggleAttribute('current', el.getAttribute('tool') === tool);
        });
      });
    });
    this.sub('^videoServiceName', (val) => {
      this.$.pageHint = `Open on ${val}`;
    });
    this.sub('^areScenesFolded', (val) => {
      this.$.sceneListIcon = val ? 'left_panel_open' : 'left_panel_close';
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

  hr {
    width: 20px;
    margin: 4px auto;
    border: none;
    border-top: var(--edge-light);
  }

  button[text] {
    padding: 0;
    font-size: var(--text-min);
  }

  button[round][current]:not(:disabled) {
    background-color: rgba(255, 255, 255, .2);
    color: inherit;
  }
}
`;

CitLeftPanel.template = html`
<img 
  src="/static/logo.svg"
  ${{onclick: '^onSettingsOpen'}}
  title="Settings"
  width="32" height="32">

<cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
  <div ui-ctx="stories" ${{'@hidden': '!^isStoryOpen'}}>
    <button round
      ${{onclick: '^onSceneListToggle'}}
      title="Scenes">
      <span class="material-symbols-outlined">{{sceneListIcon}}</span>
    </button>
  </div>
  <div ui-ctx="images" ${{'@hidden': '!^openedId'}}>
    <button round tool="crop"
      ${{'@disabled': '!^canEditImage', onclick: 'onToolClick'}}
      title="Crop and Rotate">${icon('crop')}</button>
    <button round tool="light"
      ${{'@disabled': '!^canEditImage', onclick: 'onToolClick'}}
      title="Light and Color">${icon('tune')}</button>
    <button round tool="mark"
      ${{'@disabled': '!^canEditImage', onclick: 'onToolClick'}}
      title="Watermark">${icon('branding_watermark')}</button>
    <hr>
  </div>
  <div ui-ctx="images stories video ai" ${{'@hidden': '!canZoom'}}>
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
  </div>
  <div ui-ctx="images" ${{'@hidden': '!^openedId'}}>
    <hr>
    <button round
      ${{'@disabled': '!^canUndoEdits', onclick: '^onEditsUndo'}}
      title="Undo">${icon('undo')}</button>
    <button round
      ${{'@disabled': '!^canRedoEdits', onclick: '^onEditsRedo'}}
      title="Redo">${icon('redo')}</button>
    <button round
      ${{'@disabled': '!canCompare', '@current': '^isComparing', onclick: '^onCompareClick'}}
      title="Compare with the Original">${icon('compare')}</button>
    <button round
      ${{onclick: '^onTabOpen'}}
      title="Open in a New Tab">${icon('open_in_new')}</button>
  </div>
  <div ui-ctx="ai" ${{'@hidden': '!^openedId'}}>
    <hr>
    <button round
      ${{onclick: '^onTabOpen'}}
      title="Open in a New Tab">${icon('open_in_new')}</button>
  </div>
  <div ui-ctx="video" ${{'@hidden': '!^openedId'}}>
    <hr ${{'@hidden': '!canZoom'}}>
    <button round
      ${{'@disabled': '!^videoPageUrl', onclick: '^onVideoPageOpen', '@title': 'pageHint'}}>${icon('open_in_new')}</button>
  </div>
  <div ui-ctx="images video" ${{'@hidden': '!^isBrowsing'}}>
    <button round
      ${{'@disabled': '!hasFolders', onclick: '^onTreeToggle'}}
      title="Folders">
      <span class="material-symbols-outlined">{{treeIcon}}</span>
    </button>
  </div>
  <div ui-ctx="ims" ${{'@hidden': '!^isWidgetOpen'}}>
    <button round
      ${{'@disabled': '!^canUndoWidget', onclick: '^onWidgetUndo'}}
      title="Undo">${icon('undo')}</button>
    <button round
      ${{'@disabled': '!^canRedoWidget', onclick: '^onWidgetRedo'}}
      title="Redo">${icon('redo')}</button>
    <button round
      ${{'@disabled': '!^hasWidgetContent', onclick: '^onWidgetTabOpen'}}
      title="Open in a New Tab">${icon('open_in_new')}</button>
  </div>
  <div ui-ctx="stories" ${{'@hidden': '!^isStoryOpen'}}>
    <button round
      ${{'@hidden': '^isMapShown', '@disabled': '!canAddSpot', '@current': '^isAddingSpot', onclick: '^onSpotToolClick'}}
      title="Add Hotspot">${icon('add')}</button>
    <button round
      ${{'@disabled': '!canUndo', onclick: '^onStoryUndo'}}
      title="Undo">${icon('undo')}</button>
    <button round
      ${{'@disabled': '!canRedo', onclick: '^onStoryRedo'}}
      title="Redo">${icon('redo')}</button>
    <button round
      ${{'@disabled': '!^canRunStory', onclick: '^onStoryTabOpen'}}
      title="Open in a New Tab">${icon('open_in_new')}</button>
  </div>
  <div ui-ctx="images ims stories video ai" ${{'@hidden': '!!^isItemOpen'}}>
    <button round
      ${{onclick: '^scrollTop'}}
      title="Scroll to Top">${icon('arrow_upward')}</button>
    <button round
      ${{'@disabled': '!^hasSelection', onclick: '^scrollToSelection'}}
      title="Go to Selection">${icon('flag')}</button>
    <button round
      ${{onclick: '^scrollBottom'}}
      title="Scroll to Bottom">${icon('arrow_downward')}</button>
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