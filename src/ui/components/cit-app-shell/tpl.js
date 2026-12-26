import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const CIT_UI_TPL = html`
<div panel column>
  <cit-left-panel></cit-left-panel>
</div>

<div work>
  <div viewport>

    <cit-tabs write-to="APP/uiCtx" process-inner-html="false">
      <button tab="images" title="Images" style="--tab-color: var(--color-accent);">${icon('imagesmode')}Images</button>
      <button tab="ims" title="IMS Widgets" style="--tab-color: #00c3ffff;">${icon('animated_images')}IMS Widgets</button>
      <button tab="stories" title="IMS Stories">${icon('auto_stories')}IMS Stories</button>
      <button tab="video" title="Video">${icon('play_circle')}Video</button>
      <button tab="ai" title="AI Tools">${icon('robot')}AI Tools</button>
      <div main-controls>
        <cit-collection-menu></cit-collection-menu>
        <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
          <div ui-ctx="images">
            <button accent ${{onclick: 'onUploadClick'}}>${icon('upload')}Upload</button>
            <input type="file" multiple hidden ref="fileInput" ${{onchange: 'onFilesChosen'}}>
          </div>
        </cit-ui-ctx>
      </div>
    </cit-tabs>

    <div view>
      <cit-folder-tree></cit-folder-tree>
      <div content>
        <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
          <div ui-ctx="images">
            <cit-images-bar></cit-images-bar>
          </div>
        </cit-ui-ctx>
        <cit-dropzone process-inner-html="false">
          <div scroller ref="viewport" ${{'@hidden': '!!openedId'}}>
            <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">

              <div ui-ctx="images">
                <div loader ${{'@hidden': '!isLoading'}}>
                  ${icon('cloud_sync')}
                </div>
                <div empty-state ${{'@hidden': 'hasItems'}}>
                  ${icon('photo_library')}
                  <div title>{{emptyTitle}}</div>
                  <div sub>{{emptyText}}</div>
                  <button ${{'@hidden': '!isFiltered', onclick: 'onFilterReset'}}>Clear search</button>
                </div>
                <cit-image-grid ref="grid" ${{'@hidden': '!hasItems'}}></cit-image-grid>
              </div>

              <div ui-ctx="ims">
                <div empty-state ${{'@hidden': 'hasImsItems'}}>
                  ${icon('animated_images')}
                  <div title>No IMS widgets found</div>
                  <div sub>Save widgets from the composer to see them here</div>
                </div>
                <div tiles ${{'@hidden': '!hasImsItems'}}>
                  <div
                    itemize="imsRenderData"
                    item-tag="cit-ims-item"
                    itemize-container></div>
                </div>
              </div>

              <div ui-ctx="stories" tiles>
                <div empty-state>
                  ${icon('auto_stories')}
                  <div title>IMS Stories</div>
                  <div sub>Coming soon...</div>
                  <div>Give us a star on <a target="_blank" href="https://github.com/rnd-pro/cloud-images-toolkit">GitHub</a> to see it faster.</div>
                </div>
              </div>
              <div ui-ctx="video" tiles>
                <div empty-state>
                  ${icon('play_circle')}
                  <div title>Video</div>
                  <div sub>Coming soon...</div>
                  <div>Give us a star on <a target="_blank" href="https://github.com/rnd-pro/cloud-images-toolkit">GitHub</a> to see it faster.</div>
                </div>
              </div>
              <div ui-ctx="ai" tiles>
                <div empty-state>
                  ${icon('robot')}
                  <div title>AI Tools</div>
                  <div sub>Coming soon...</div>
                  <div>Give us a star on <a target="_blank" href="https://github.com/rnd-pro/cloud-images-toolkit">GitHub</a> to see it faster.</div>
                </div>
              </div>

            </cit-ui-ctx>
          </div>
          <cit-image-viewer ref="viewer" ${{'@hidden': '!openedId'}}></cit-image-viewer>
        </cit-dropzone>
      </div>
    </div>
  </div>

  <cit-timeline></cit-timeline>

  <div status>
    <span>{{itemsInfo}}</span>
    <span selected-size ${{'@hidden': '!hasSelection'}}>
      {{selectionSize}} selected
      <button round title="Deselect all" ${{'@hidden': '!!openedId', onclick: 'deselectAll'}}>${icon('close')}</button>
    </span>
    <span footer>&copy; ${new Date().getFullYear()} <a target="_blank" href="https://rnd-pro.com">rnd-pro.com</a></span>
  </div>
</div>

<div panel column>
  <cit-ui-ctx read-from="APP/uiCtx" process-inner-html="false">
    <cit-images-toolbar></cit-images-toolbar>
    <cit-ims-toolbar ${{'$.current': 'current', '$.hasSelection': 'hasSelection'}}></cit-ims-toolbar>
  </cit-ui-ctx>
  <cit-pop-msg></cit-pop-msg>
</div>

<cit-ims-composer></cit-ims-composer>
<cit-collection-profiles></cit-collection-profiles>
`;
