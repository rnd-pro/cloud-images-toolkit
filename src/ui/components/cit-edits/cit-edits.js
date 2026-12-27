import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { getCountText } from '../../../iso/getCountText.js';
import { getEditedParts, getPartsText } from '../../copiedEdits.js';
import { icon } from '../../icon.js';
import { getFullEdits } from '../../imageEdits.js';
import { initBlocks } from '../../initBlocks.js';
import '../cit-preview/cit-preview.js';

const PREVIEW_WIDTH = 64;

/** Edits of the selected images, and the copied ones that they can get */
export class CitEdits extends Symbiote {

  init$ = {
    isShown: false,
    info: '',
    canCopy: false,
    canPaste: false,
    copiedName: '',
    /** @type {string[]} */
    copiedContent: [],
    copiedSize: PREVIEW_WIDTH,
    pasteText: '',
    canRestore: false,
    restoreText: '',
  };

  #update = () => {
    /** @type {Object<string, CloudImageDescriptor>} */
    let images = this.$['^images'];
    /** @type {string[]} */
    let selection = this.$['^selection'].filter((imgPath) => Object.hasOwn(images, imgPath));
    let newEdits = this.$['^imageEdits'];
    let editedCount = selection.filter((imgPath) => images[imgPath].edits).length;
    let isOne = selection.length === 1;
    let parts = isOne ? getEditedParts(newEdits || getFullEdits(images[selection[0]].edits)) : [];
    /** @type {import('../../copiedEdits.js').CopiedEdits | null} */
    let copied = this.$['^copiedEdits'];
    let canPaste = copied?.collectionIndex === this.$['APP/collectionIndex'] && selection.some((imgPath) => imgPath !== copied.imgPath);

    this.$.info = isOne ? getPartsText(parts) : editedCount ? getCountText(editedCount, 'edited image') : '';
    this.$.canCopy = parts.length > 0;
    this.$.canPaste = canPaste;
    this.$.canRestore = editedCount > 0 && !newEdits;
    this.$.restoreText = editedCount === 1 ? 'Back to the original' : 'Back to the originals';
    this.$.isShown = canPaste || editedCount > 0 || parts.length > 0;
    if (canPaste) {
      this.$.copiedName = copied.imgPath.split('/').pop();
      this.$.copiedContent = [
        this.$['^getVersionPreview'](copied.cdnId, PREVIEW_WIDTH),
      ];
      this.$.pasteText = newEdits ? 'Paste...' : `Paste to ${getCountText(selection.length, 'image')}...`;
    }
  };

  renderCallback() {
    initBlocks(this);
    ['^selection', '^images', '^imageEdits', '^copiedEdits'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.#update();
  }
}

CitEdits.rootStyles = css`
cit-edits {
  display: contents;

  [info] {
    font-size: var(--text-min);
    line-height: 16px;
    color: var(--color-value);

    &:empty {
      display: none;
    }
  }

  [copied] {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    align-items: center;
    gap: var(--gap-mid);
    font-size: var(--text-min);
    line-height: 18px;

    &[hidden] {
      display: none;
    }

    cit-preview {
      height: 46px;
      background: var(--ground);
      border-radius: var(--radius-min);
      overflow: hidden;

      img {
        background: none;
      }
    }

    div {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    small {
      display: block;
      font-size: inherit;
      color: var(--color-quiet);
    }
  }
}
`;

CitEdits.template = html`
<details toolbar block="edits" ${{'@hidden': '!isShown'}}>
  <summary>Edits</summary>
  <div info ${{textContent: 'info'}}></div>
  <div copied ${{'@hidden': '!canPaste'}}>
    <cit-preview ${{'$.size': 'copiedSize', '$.content': 'copiedContent'}}></cit-preview>
    <div>{{copiedName}}<small>Copied edits</small></div>
  </div>
  <div controls>
    <button ${{'@hidden': '!canCopy', onclick: '^onEditsCopy'}}>${icon('content_copy')}Copy edits</button>
    <button ${{'@hidden': '!canPaste', onclick: '^onEditsPaste'}}>${icon('tune')}{{pasteText}}</button>
    <button ${{'@hidden': '!canRestore', '@disabled': '^isVersionBusy', onclick: '^onOriginalsRestore'}}>${icon('undo')}{{restoreText}}</button>
  </div>
</details>
`;

CitEdits.reg('cit-edits');
