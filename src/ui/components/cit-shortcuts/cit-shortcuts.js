import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import { SHORTCUT_COLUMNS } from '../../shortcutList.js';

/** @param {string[]} keys */
let createKeys = (keys) => keys.map((key) => `<kbd>${key}</kbd>`).join('');

/** @param {import('../../shortcutList.js').ShortcutGroup} group */
let createGroup = ({ name, rows }) => /*html*/ `
  <h3>${name}</h3>
  ${rows.map(([action, ...ways]) => `<p>${action}<span>${ways.map(createKeys).join('<i>or</i>')}</span></p>`).join('')}
`;

/** The list of keyboard shortcuts */
export class CitShortcuts extends Symbiote {

  init$ = {
    onClose: () => {
      this.ref.dialog.close();
    },
  };

  open() {
    this.ref.dialog.showModal();
  }
}

CitShortcuts.rootStyles = css`
cit-shortcuts {
  position: absolute;

  dialog {
    width: 760px;

    > div {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0 48px;
      padding: 16px 20px 20px;
    }
  }

  h3 {
    margin: 0 0 4px;
    font-size: var(--text-min);
    font-weight: 400;
    color: var(--color-quiet);

    p + & {
      margin-top: 18px;
    }
  }

  p {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 28px;
    margin: 0;
    color: var(--color-text);

    span {
      display: flex;
      align-items: center;
      gap: 4px;
    }
  }

  i {
    font-size: var(--text-min);
    font-style: normal;
    color: var(--color-quiet);
  }

  kbd {
    display: grid;
    place-items: center;
    min-width: 22px;
    height: 22px;
    padding: 0 6px;
    background-color: var(--bg-well);
    border-radius: var(--radius-min);
    font: var(--text-min) sans-serif;
    color: var(--color-2);
  }
}
`;

CitShortcuts.template = html`
<dialog window ref="dialog">
  <header>
    <div>Keyboard shortcuts</div>
    <button round title="Close" ${{onclick: 'onClose'}}>${icon('close')}</button>
  </header>
  <div tabindex="-1" autofocus>
    ${SHORTCUT_COLUMNS.map((groups) => `<div>${groups.map(createGroup).join('')}</div>`).join('')}
  </div>
</dialog>
`;

CitShortcuts.reg('cit-shortcuts');
