import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<details toolbar block="summary">
  <summary>{{caption}}<b ${{textContent: 'subject', '@title': 'subject'}}></b></summary>
  <cit-navigator ${{'@hidden': '!hasPreview', '@openable': 'canOpen', '$.content': 'previewContent', onclick: 'onPreviewClick'}}></cit-navigator>
  <div thumbs itemize="thumbs" item-tag="cit-preview" ${{'@hidden': '!hasThumbs'}}></div>
  <cit-facts ${{'@hidden': '!hasFacts', '$.facts': 'facts'}}></cit-facts>
  <button ${{'@hidden': '!canCheck', onclick: '^onCheck'}}>${icon('refresh')}Check again</button>
  <button ${{'@hidden': '!canUseAi', onclick: '^onAiChange'}}>${icon('robot')}Change with AI</button>
</details>

<cit-edits></cit-edits>

<details toolbar block="versions" ${{'@hidden': '!versionCount'}}>
  <summary>Versions<b>{{versionCount}}</b></summary>
  <cit-versions></cit-versions>
</details>

<details toolbar block="meta" ${{'@hidden': '!hasSelection'}}>
  <summary>Description and tags</summary>
  <cit-image-meta></cit-image-meta>
</details>

<details toolbar block="code" ${{'@hidden': '!isOne'}}>
  <summary>Links and code</summary>
  <div controls grow ${{onclick: 'onVariantClick', innerHTML: 'variantButtons'}}></div>
  <pre><code contenteditable="true">{{embedCode}}</code></pre>
  <button ${{onclick: 'onEmbedCopy'}}>${icon('content_copy')}Copy embed code</button>
</details>

<details toolbar block="widget" ${{'@hidden': '!hasSelection'}}>
  <summary>Create widget</summary>
  <div widgets ${{onclick: 'onWidgetTypeClick'}}>
    <button type="spinner">${icon('motion_play')}Spinner</button>
    <button type="gallery">${icon('gallery_thumbnail')}Gallery</button>
    <button type="diff">${icon('photo_library')}Difference</button>
    <button type="pano">${icon('panorama_photosphere')}Panorama</button>
  </div>
</details>

<details toolbar block="files" ${{'@hidden': '!hasSelection'}}>
  <summary>Files</summary>
  <div controls grow>
    <button title="Download to the local folder" ${{onclick: '^onFetch'}}>${icon('download')}Download</button>
    <button title="Copy the CDN IDs" ${{onclick: '^copySelectionJson'}}>${icon('copy_all')}Copy JSON</button>
    <button title="Delete from the CDN and the local folder" ${{onclick: '^onRemove'}}>${icon('delete')}Delete</button>
  </div>
</details>
`;
