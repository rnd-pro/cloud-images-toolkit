import { html } from '@symbiotejs/symbiote';
import { VIDEO_SERVICES } from '../../../iso/videoServices.js';
import { icon } from '../../icon.js';

const SERVICE_NAMES = new Intl.ListFormat('en', {
  type: 'disjunction',
}).format(Object.values(VIDEO_SERVICES).map(({ name }) => name));

export const CIT_UI_TPL = html`
<div panel column>
  <cit-left-panel></cit-left-panel>
</div>

<div work>
  <div viewport>

    <cit-tabs write-to="APP/uiCtx" can-leave="^canLeaveImage" process-inner-html="false">
      <button tab="images" title="Images" style="--tab-color: var(--color-accent);">${icon('imagesmode')}Images</button>
      <button tab="ims" title="IMS Widgets" style="--tab-color: #00c3ffff;">${icon('animated_images')}IMS Widgets</button>
      <button tab="stories" title="IMS Stories">${icon('auto_stories')}IMS Stories</button>
      <button tab="video" title="Video">${icon('play_circle')}Video</button>
      <button tab="ai" title="AI Tools">${icon('robot')}AI Tools</button>
      <div main-controls>
        <cit-collection-menu></cit-collection-menu>
        <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
          <div ui-ctx="images" ${{'@hidden': 'isEditing'}}>
            <button accent ${{onclick: 'onUploadClick'}}>${icon('upload')}Upload</button>
          </div>
          <div ui-ctx="images" ${{'@hidden': '!isEditing'}}>
            <button accent ${{'@disabled': '!canSaveEdits', onclick: 'onEditsSave'}}>${icon('save')}Save</button>
          </div>
          <div ui-ctx="ims" ${{'@hidden': 'isWidgetOpen'}}>
            <cit-menu accent icon="keyboard_arrow_down" label="New widget" ${{'$.items': 'newWidgetItems', '$.onSelect': 'onWidgetCreate'}}></cit-menu>
          </div>
          <div ui-ctx="ims" ${{'@hidden': '!isWidgetOpen'}}>
            <button accent ${{'@disabled': '!canSaveWidget', onclick: 'onWidgetSave'}}>${icon('save')}Save</button>
          </div>
          <div ui-ctx="stories" ${{'@hidden': 'isStoryOpen'}}>
            <button accent ${{onclick: 'onStoryCreate'}}>${icon('add')}New story</button>
          </div>
          <div ui-ctx="stories" ${{'@hidden': '!isStoryOpen'}}>
            <button accent ${{'@disabled': '!canSaveStory', onclick: 'onStorySave'}}>${icon('save')}Save</button>
          </div>
          <div ui-ctx="video" ${{'@hidden': 'needsVideoService'}}>
            <button accent ${{'@hidden': 'needsSignIn', onclick: 'onUploadClick'}}>${icon('upload')}Upload</button>
            <button accent ${{'@hidden': '!needsSignIn', onclick: 'onSignIn'}}>${icon('link')}Connect {{serviceName}}</button>
          </div>
        </cit-ui-ctx>
        <input type="file" multiple hidden ref="fileInput" ${{onchange: 'onFilesChosen'}}>
      </div>
    </cit-tabs>

    <div view>
      <cit-folder-tree></cit-folder-tree>
      <cit-scene-list></cit-scene-list>
      <div content>
        <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
          <div ui-ctx="images" ${{'@hidden': 'isProblemsOpen'}}>
            <cit-view-bar source="images" can-add-folder></cit-view-bar>
          </div>
          <div ui-ctx="images video" ${{'@hidden': '!isProblemsOpen'}}>
            <cit-view-bar source="problems"></cit-view-bar>
          </div>
          <div ui-ctx="ims">
            <cit-view-bar source="widgets"></cit-view-bar>
          </div>
          <div ui-ctx="stories">
            <cit-view-bar source="stories"></cit-view-bar>
          </div>
          <div ui-ctx="video" ${{'@hidden': 'needsVideoService'}}>
            <cit-view-bar source="videos" can-add-folder ${{'@hidden': 'isProblemsOpen'}}></cit-view-bar>
            <cit-move-bar ${{'@hidden': '!isBrowsing'}}></cit-move-bar>
          </div>
          <div ui-ctx="ai" ${{'@hidden': '!hasAiService'}}>
            <cit-view-bar source="ai"></cit-view-bar>
          </div>
        </cit-ui-ctx>
        <cit-dropzone process-inner-html="false">
          <div scroller ref="viewport" ${{'@hidden': '!isGridShown'}}>
            <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">

              <div ui-ctx="images ims stories video" ${{'@hidden': 'needsVideoService'}}>
                <div empty-state ${{'@hidden': 'hasItems'}}>
                  <span class="material-symbols-outlined">{{emptyIcon}}</span>
                  <div title>{{emptyTitle}}</div>
                  <div sub>{{emptyText}}</div>
                  <button ${{'@hidden': '!isFiltered', onclick: 'onFilterReset'}}>Clear search</button>
                </div>
                <cit-image-grid ref="grid" ${{'@hidden': '!hasItems'}}></cit-image-grid>
              </div>

              <div ui-ctx="video" ${{'@hidden': '!needsVideoService'}}>
                <div empty-state>
                  ${icon('movie')}
                  <div title>This collection has no videos</div>
                  <div sub>Choose a video service in the settings: ${SERVICE_NAMES}</div>
                  <button ${{onclick: 'onVideoSettingsOpen'}}>Open settings</button>
                </div>
              </div>

            </cit-ui-ctx>
          </div>
          <div scroller ref="problems" ${{'@hidden': '!areProblemsShown'}}>
            <cit-problems></cit-problems>
          </div>
          <div scroller ref="aiResults" ${{'@hidden': '!areAiResultsShown'}}>
            <cit-ai-results></cit-ai-results>
          </div>
          <cit-image-viewer ref="viewer" ${{'@hidden': '!isImageShown'}}></cit-image-viewer>
          <cit-video-viewer ref="videoViewer" ${{'@hidden': '!isVideoShown'}}></cit-video-viewer>
          <cit-image-editor ref="imageEditor" ${{'@hidden': '!isEditorShown'}}></cit-image-editor>
          <cit-widget-editor ref="widgetEditor" ${{'@hidden': '!isWidgetShown'}}></cit-widget-editor>
          <cit-story-editor ref="storyEditor" ${{'@hidden': '!isSceneShown'}}></cit-story-editor>
          <cit-story-map ref="storyMap" ${{'@hidden': '!isMapShown'}}></cit-story-map>
        </cit-dropzone>
        <cit-messages></cit-messages>
      </div>
    </div>
  </div>

  <cit-timeline></cit-timeline>
  <cit-video-line></cit-video-line>
  <cit-widget-strip ${{'@hidden': '!isWidgetShown'}}></cit-widget-strip>
  <cit-spot-timeline></cit-spot-timeline>

  <div status>
    <span ${{'@hidden': 'isStoryShown'}}>{{itemsInfo}}</span>
    <span ${{'@hidden': '!isStoryShown'}}>{{storyInfo}}</span>
    <cit-story-problems></cit-story-problems>
    <span selected-size ${{'@hidden': '!hasSelection'}}>
      {{selectionSize}} selected
      <button round title="Deselect all" ${{'@hidden': '!!openedId', onclick: 'deselectAll'}}>${icon('close')}</button>
    </span>
    <cit-activity ref="activity"></cit-activity>
    <span footer>&copy; ${new Date().getFullYear()} <a target="_blank" href="https://rnd-pro.com">rnd-pro.com</a></span>
  </div>
</div>

<div panel column>
  <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
    <cit-images-toolbar ${{'@hidden': '!!editTool'}}></cit-images-toolbar>
    <cit-edit-panel ${{'@hidden': '!editTool'}}></cit-edit-panel>
    <cit-widget-panel></cit-widget-panel>
    <cit-story-panel ref="storyPanel"></cit-story-panel>
    <cit-video-panel ${{'@hidden': 'needsVideoService'}}></cit-video-panel>
    <cit-ai-panel ref="aiPanel" ${{'@hidden': '!hasAiService'}}></cit-ai-panel>
  </cit-ui-ctx>
</div>

<cit-replace-dialog></cit-replace-dialog>
<cit-save-as ref="saveAs"></cit-save-as>
<cit-paste-edits ref="pasteEdits"></cit-paste-edits>
<cit-suggest-texts ref="suggestTexts"></cit-suggest-texts>
<cit-image-picker ref="picker"></cit-image-picker>
<cit-cover-picker ref="coverPicker"></cit-cover-picker>
<cit-add-subtitles ref="addSubtitles"></cit-add-subtitles>
<cit-widget-picker ref="widgetPicker"></cit-widget-picker>
<cit-settings ref="settings"></cit-settings>
<cit-question ref="question"></cit-question>
<cit-shortcuts ref="shortcuts"></cit-shortcuts>
`;
