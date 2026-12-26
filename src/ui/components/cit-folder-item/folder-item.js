import Symbiote, { html } from '@symbiotejs/symbiote';
import styles from './css.js';

export class FolderItem extends Symbiote {

  onClick = () => {
    let isSelected = this.classList.toggle('selected');
    let selectionSet = new Set(this.$['^selection']);
    this.$.content.forEach((key) => {
      if (isSelected) {
        selectionSet.add(key);
      } else {
        selectionSet.delete(key);
      }
    });
    this.$['^selection'] = Array.from(selectionSet);
  }

  onDblClick = () => {
    this.$['^folderHistory'] = this.$.path.split('/').filter(Boolean);
    this.$['^filterSubstr'] = this.$['^folderHistory'].join('/') + '/';
    this.$['^scrollTop']();
  }

  renderCallback() {
    this.addEventListener('click', this.onClick);
    this.addEventListener('dblclick', this.onDblClick);
    
    this.sub('^selection', (/** @type {Array<string>} */ val) => {
      this.classList.toggle('selected', this.$.content.every((key) => val.includes(key)));
    });
  }

  destroyCallback() {
    this.removeEventListener('dblclick', this.onDblClick);
    this.removeEventListener('click', this.onClick);
  }
}

FolderItem.rootStyles = styles;

FolderItem.template = html`
<div folder>
  <div size>{{size}}</div>
</div>
<div name>{{_KEY_}}</div>
`;

FolderItem.reg('cit-folder-item');

export default FolderItem;