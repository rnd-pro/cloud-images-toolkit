import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import { VISIBILITY_NAMES } from '../../videoFacts.js';

export const template = html`
<details toolbar block="video">
  <summary>{{caption}}<b ${{textContent: 'subject', '@title': 'subject'}}></b></summary>
  <cit-preview ${{'@hidden': '!hasPreview', '$.size': 'previewSize', '$.content': 'previewContent', '@opened': '^isVideoShown', onclick: '^onSelectionOpen'}}></cit-preview>
  <div thumbs itemize="thumbs" item-tag="cit-preview" ${{'@hidden': '!hasThumbs'}}></div>
  <div error ${{'@hidden': '!error'}}>{{error}}</div>
  <cit-facts ${{'@hidden': '!hasFacts', '$.facts': 'facts'}}></cit-facts>
  <button ${{'@hidden': '!canCheck', onclick: '^onCheck'}}>${icon('refresh')}Check again</button>
  <div offer ${{'@hidden': '!moveText'}}>
    <div note>{{moveText}}</div>
    <button ${{'@hidden': '!canMove', onclick: '^onSelectionMove'}}>${icon('upload')}Move</button>
  </div>
  <div offer ${{'@hidden': '!changedText'}}>
    <div note>{{changedText}}</div>
    <button ${{onclick: '^onChangedUpload'}}>${icon('upload')}{{changedAction}}</button>
  </div>
</details>

<details toolbar block="video-cover" ${{'@hidden': '!isOne'}}>
  <summary>Cover</summary>
  <cit-video-cover></cit-video-cover>
</details>

<details toolbar block="video-subtitles" ${{'@hidden': '!isOne'}}>
  <summary>Subtitles</summary>
  <cit-video-subtitles></cit-video-subtitles>
</details>

<details toolbar block="video-visibility" ${{'@hidden': '!hasVisibility'}}>
  <summary>Who can see it</summary>
  <div controls grow ref="visibility" ${{onclick: 'onVisibilityClick'}}>
    ${Object.entries(VISIBILITY_NAMES).map(([value, name]) => `<button visibility="${value}">${name}</button>`).join('')}
  </div>
  <div note ${{'@hidden': '!visibilityNote'}}>{{visibilityNote}}</div>
</details>

<details toolbar block="video-versions" ${{'@hidden': '!versionCount'}}>
  <summary>Versions<b>{{versionCount}}</b></summary>
  <cit-versions></cit-versions>
</details>

<details toolbar block="video-meta" ${{'@hidden': '!hasSelection'}}>
  <summary>Description and tags</summary>
  <cit-image-meta videos></cit-image-meta>
</details>

<details toolbar block="video-code" ${{'@hidden': '!isOne'}}>
  <summary>Links and code</summary>
  <div controls grow>
    <button ${{'@disabled': '!pageUrl', onclick: 'onPageOpen'}}>${icon('open_in_new')}{{pageName}}</button>
    <button ${{'@disabled': '!pageUrl', onclick: 'onLinkCopy'}}>${icon('link')}Copy link</button>
  </div>
  <div note ${{'@hidden': '!playerNote'}}>{{playerNote}}</div>
  <pre ${{'@hidden': '!playerCode'}}><code>{{playerCode}}</code></pre>
  <button ${{'@hidden': '!playerCode', onclick: 'onCodeCopy'}}>${icon('content_copy')}Copy embed code</button>
</details>

<details toolbar block="video-widget" ${{'@hidden': '!isOne'}}>
  <summary>Create widget</summary>
  <button ${{onclick: '^onVideoWidgetCreate'}}>${icon('movie')}Video</button>
</details>

<details toolbar block="video-files" ${{'@hidden': '!hasSelection'}}>
  <summary>Files</summary>
  <div controls grow>
    <button title="Copy the video IDs" ${{onclick: '^copySelectionJson'}}>${icon('copy_all')}Copy JSON</button>
    <button title="Delete from the video service and the local folder" ${{onclick: '^onVideosDelete'}}>${icon('delete')}Delete</button>
  </div>
</details>

<details toolbar block="video-account" ${{'@hidden': '!accountText'}}>
  <summary>{{^serviceName}}<b>{{accountName}}</b></summary>
  <div note>{{accountText}}</div>
  <a target="_blank" ${{'@href': 'helpUrl', '@hidden': '!needsHelp'}}>How to do it</a>
  <button ${{onclick: '^onSignIn', '@hidden': '!canChangeAccount'}}>${icon('link')}Connect another channel</button>
</details>
`;
