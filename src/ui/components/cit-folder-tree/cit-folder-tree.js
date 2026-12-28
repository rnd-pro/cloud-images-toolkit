import Symbiote, { html, css } from '@symbiotejs/symbiote';

export class FolderTree extends Symbiote {

  #openedPaths = new Set();

  init$ = {
    rows: [],

    onRowClick: (e) => {
      let row = e.target.closest('cit-folder-row');
      if (!row) {
        return;
      }
      let path = row.$.path;
      if (!e.target.closest('[toggle]')) {
        this.$['^onFolderOpen'](path);
      } else if (!this.#openedPaths.delete(path)) {
        this.#openedPaths.add(path);
      }
      this.#updateRows();
    },
  };

  /**
   * @param {import('../../getFolderTree.js').FolderNode} folder
   * @param {number} [level]
   */
  #getRows(folder, level = 0) {
    let isOpened = !level || this.#openedPaths.has(folder.path);
    let row = {
      path: folder.path,
      name: folder.name,
      size: folder.size,
      isRoot: !level,
      toggleIcon: folder.folders.length ? (isOpened ? 'keyboard_arrow_down' : 'chevron_right') : '',
      folderIcon: isOpened && folder.folders.length ? 'folder_open' : 'folder',
      indent: `${4 + Math.max(level - 1, 0) * 14}px`,
      isCurrent: folder.path === this.$['^folder'],
    };
    return [
      row,
      ...(isOpened ? folder.folders.flatMap((subfolder) => this.#getRows(subfolder, level + 1)) : []),
    ];
  }

  #updateRows() {
    let tree = this.$['^folderTree'];
    this.$.rows = tree ? this.#getRows(tree) : [];
  }

  #updateVisibility() {
    let hasFolders = this.$['^folderTree']?.folders.length > 0;
    this.toggleAttribute('hidden', !this.$['^isBrowsing'] || this.$['^isTreeFolded'] || !hasFolders);
  }

  renderCallback() {
    this.sub('^folderTree', () => {
      this.#updateRows();
      this.#updateVisibility();
    });

    ['^isTreeFolded', '^isBrowsing'].forEach((name) => {
      this.sub(name, () => this.#updateVisibility());
    });

    this.sub('^folder', (/** @type {string} */ folder) => {
      let path = '';
      for (let name of folder.split('/').slice(0, -1)) {
        path += `${name}/`;
        this.#openedPaths.add(path);
      }
      this.#updateRows();
    }, false);
  }
}

FolderTree.rootStyles = css`
cit-folder-tree {
  flex: none;
  width: var(--tree-width);
  overflow: auto;
  padding: var(--gap-mid) 0;
  background-color: var(--bg-shade);
  color: var(--color-text);
  font-size: var(--text-min);
  user-select: none;

  &[hidden] {
    display: none;
  }

  [row] {
    display: flex;
    align-items: center;
    gap: 4px;
    height: var(--ui-size);
    padding-right: var(--gap-mid);
    white-space: nowrap;
    cursor: pointer;

    &:hover {
      background-color: rgba(255, 255, 255, .05);
    }

    &[current] {
      background-color: var(--bg-active);
      color: var(--color-2);
    }

    .material-symbols-outlined {
      flex: none;
      width: 16px;
      font-size: 16px;
      color: var(--color-quiet);

      &[hidden] {
        display: none;
      }
    }

    [toggle] {
      width: var(--ui-size);
      margin: 0 -8px;
      line-height: var(--ui-size);
      text-align: center;
    }

    [name] {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    [size] {
      margin-left: auto;
      color: var(--color-quiet);
    }
  }
}
`;

FolderTree.template = html`
<div itemize="rows" item-tag="cit-folder-row" ${{onclick: 'onRowClick'}}>
  <template>
    <div row ${{'@current': 'isCurrent', '@title': 'name', 'style.paddingLeft': 'indent'}}>
      <span toggle class="material-symbols-outlined" ${{'@hidden': 'isRoot'}}>{{toggleIcon}}</span>
      <span class="material-symbols-outlined">{{folderIcon}}</span>
      <span name>{{name}}</span>
      <span size>{{size}}</span>
    </div>
  </template>
</div>
`;

FolderTree.reg('cit-folder-tree');
