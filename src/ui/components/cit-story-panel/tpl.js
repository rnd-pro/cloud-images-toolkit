import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<details toolbar block="story-summary" ${{'@hidden': '!isList'}}>
  <summary>{{caption}}<b ${{textContent: 'subject', '@title': 'subject'}}></b></summary>
  <cit-preview ${{'@hidden': '!hasPicture', '$.size': 'pictureSize', '$.content': 'pictures', onclick: 'onOpen'}}></cit-preview>
  <div thumbs itemize="thumbs" item-tag="cit-preview" ${{'@hidden': '!hasThumbs'}}></div>
  <cit-facts ${{'$.facts': 'facts'}}></cit-facts>
</details>

<details toolbar block="hotspot" ${{'@hidden': '!hasSpot'}}>
  <summary>Hotspot</summary>
  <cit-setting-list ref="spotSettings" ${{'$.settings': 'spotSettings', '$.onChange': 'onSpotSetting'}}></cit-setting-list>
  <div note ${{'@hidden': '!spotNote'}}>{{spotNote}}</div>
  <div controls grow>
    <button ${{'@hidden': '!canRemovePosition', onclick: '^onPositionRemove'}}>${icon('delete')}Delete position</button>
    <button ${{onclick: '^onSpotRemove'}}>${icon('delete')}Delete hotspot</button>
  </div>
</details>

<details toolbar block="scene" ${{'@hidden': '!hasScene'}}>
  <summary>Scene<b ${{textContent: 'sceneName', '@title': 'sceneName'}}></b></summary>
  <cit-setting-list ${{'@hidden': 'isRunning', '$.settings': 'sceneSettings', '$.onChange': 'onSceneSetting'}}></cit-setting-list>
  <cit-facts ${{'$.facts': 'sceneFacts'}}></cit-facts>
  <div controls grow ${{'@hidden': 'isRunning'}}>
    <button ${{'@hidden': '!canEditWidget', onclick: '^onSceneWidgetEdit'}}>${icon('edit')}Edit widget</button>
    <button ${{'@hidden': 'canEditWidget', onclick: '^onSceneWidgetChoose'}}>${icon('animated_images')}Choose widget</button>
    <button title="Remove from the story, the widget stays" ${{onclick: '^onSceneRemove'}}>${icon('delete')}Remove</button>
  </div>
</details>

<details toolbar block="visited" ${{'@hidden': '!isRunning'}}>
  <summary>Visited</summary>
  <cit-facts ${{'$.facts': 'visitedFacts'}}></cit-facts>
</details>

<details toolbar block="story" ${{'@hidden': '!isEditing'}}>
  <summary>Story</summary>
  <cit-setting-list ${{'$.settings': 'storySettings', '$.onChange': 'onStorySetting'}}></cit-setting-list>
</details>

<details toolbar block="story-code" ${{'@hidden': '!hasCode'}}>
  <summary>Embed code</summary>
  <pre wrap ${{'@hidden': 'isAddressMissing', '@pale': '!canCopyCode'}}><code>{{embedCode}}</code></pre>
  <button ${{'@hidden': 'isAddressMissing', '@disabled': '!canCopyCode', onclick: 'onCodeCopy'}}>${icon('content_copy')}Copy embed code</button>
  <div note ${{'@hidden': 'canCopyCode'}}>{{codeNote}}</div>
  <button ${{'@hidden': '!isAddressMissing', onclick: '^onSettingsOpen'}}>${icon('settings')}Open settings</button>
</details>

<details toolbar block="story-files" ${{'@hidden': '!canDelete'}}>
  <summary>Files</summary>
  <div controls grow>
    <button ${{'@hidden': '!canOpen', onclick: 'onOpen'}}>${icon('edit')}Edit</button>
    <button ${{onclick: '^onStoriesDelete'}}>${icon('delete')}Delete</button>
  </div>
</details>
`;
