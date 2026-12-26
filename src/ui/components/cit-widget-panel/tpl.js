import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<div settings ${{'@hidden': 'isList'}}>
  <cit-tabs write-to="APP/widgetTab" process-inner-html="false">
    <button tab="settings">${icon('tune')}Settings</button>
    <button tab="json">${icon('data_object')}JSON</button>
  </cit-tabs>
  <div toolbar>
    <cit-ui-ctx read-from="APP/widgetTab" process-inner-html="false">
      <div ui-ctx="settings">
        <cit-widget-settings></cit-widget-settings>
      </div>
      <div ui-ctx="json">
        <cit-json ${{'$.data': '^widget', '$.error': '^widgetError', '$.onChange': 'onJsonChange', '$.onError': '^onWidgetError'}}></cit-json>
      </div>
    </cit-ui-ctx>
  </div>
</div>

<details toolbar block="widget-summary" ${{'@hidden': '!isList'}}>
  <summary>{{caption}}<b ${{textContent: 'subject', '@title': 'subject'}}></b></summary>
  <cit-preview ${{'@hidden': '!hasPicture', '$.size': 'pictureSize', '$.content': 'pictures', onclick: 'onOpen'}}></cit-preview>
  <div thumbs itemize="thumbs" item-tag="cit-preview" ${{'@hidden': '!hasThumbs'}}></div>
  <cit-facts ${{'$.facts': 'facts'}}></cit-facts>
</details>

<details toolbar block="widget-code" ${{'@hidden': '!hasData'}}>
  <summary>Embed code</summary>
  <label>
    Common viewer
    <input type="checkbox" switch ref="viewerSwitch" title="The code for ims-viewer, which loads any type of widget" ${{onchange: 'onViewerToggle'}}>
  </label>
  <pre wrap ${{'@pale': '!canCopyCode'}}><code>{{embedCode}}</code></pre>
  <button ${{'@disabled': '!canCopyCode', onclick: 'onCodeCopy'}}>${icon('content_copy')}Copy embed code</button>
  <div note ${{'@hidden': 'canCopyCode'}}>Save the widget to use this code</div>
</details>

<details toolbar block="widget-files" ${{'@hidden': '!canDelete'}}>
  <summary>Files</summary>
  <div controls grow>
    <button ${{'@hidden': '!canOpen', onclick: 'onOpen'}}>${icon('edit')}Edit</button>
    <button ${{'@hidden': '!canOpen', onclick: 'onJsonCopy'}}>${icon('data_object')}Copy JSON</button>
    <button ${{'@disabled': '!canMakeStory', onclick: '^onStoryCreateFromWidgets'}}>${icon('auto_stories')}Create story</button>
    <button ${{onclick: '^onWidgetsDelete'}}>${icon('delete')}Delete</button>
  </div>
</details>

<details toolbar block="widget-export" ${{'@hidden': 'isList'}}>
  <summary>Files</summary>
  <div controls grow>
    <button ${{onclick: 'onFileSave'}}>${icon('save_as')}Save file</button>
    <button ${{onclick: 'onJsonCopy'}}>${icon('data_object')}Copy JSON</button>
  </div>
</details>

<details toolbar block="widget-image" ref="imageBlock" ${{'@hidden': 'isList'}}>
  <summary>Data as an image</summary>
  <input type="text" title="Path of the new image" ${{value: 'imagePath', oninput: 'onImagePathInput'}}>
  <div data-image>
    <img alt="" ${{src: 'dataImage'}}>
    <button ${{onclick: 'onImagePublish'}}>${icon('upload_file')}Publish</button>
  </div>
</details>
`;
