import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';
import { SETTING_GROUPS } from '../../settingFields.js';

export const template = html`
<dialog window ref="dialog" ${{onkeydown: 'onKey'}}>
  <header>
    <div>Settings</div>
    <cit-tabs write-to="APP/settingsTab" process-inner-html="false">
      <button tab="settings">Settings</button>
      <button tab="json">JSON</button>
    </cit-tabs>
    <button round title="Close" ${{onclick: 'onClose'}}>${icon('close')}</button>
  </header>
  <div>
    <nav>
      <h3>Collections</h3>
      <div itemize="collections" item-tag="cit-settings-collection">
        <template>
          <button ${{'@current': 'isCurrent', '@changed': 'isChanged', onclick: '^onCollectionClick'}}>{{name}}<span class="material-symbols-outlined" ${{'@hidden': '!isWrong'}}>error</span></button>
        </template>
      </div>
      <cit-ui-ctx read-from="APP/settingsTab" process-inner-html="false">
        <div ui-ctx="settings">
          <h3>{{name}}</h3>
          <div itemize="groups" item-tag="cit-settings-group">
            <template>
              <button ${{'@current': 'isCurrent', onclick: '^onGroupClick'}}>{{name}}<span class="material-symbols-outlined" ${{'@hidden': '!isWrong'}}>error</span></button>
            </template>
          </div>
        </div>
      </cit-ui-ctx>
    </nav>
    <div form ref="form" tabindex="-1" autofocus ${{onscroll: 'onScroll'}}>
      <cit-ui-ctx read-from="APP/settingsTab" process-inner-html="false">
        <div ui-ctx="settings">
          ${SETTING_GROUPS.map(({ name, fields }) => /*html*/ `
            <section>
              <h2>${name}</h2>
              ${fields.map(({ id }) => `<cit-config-setting field="${id}"></cit-config-setting>`).join('')}
            </section>
          `).join('')}
        </div>
        <div ui-ctx="json">
          <cit-json ${{'$.data': 'profile', '$.error': 'jsonError', '$.onChange': 'onJsonChange', '$.onError': 'onJsonError'}}></cit-json>
        </div>
      </cit-ui-ctx>
    </div>
  </div>
  <footer>
    <div ${{'@wrong': 'isNoteWrong', textContent: 'note'}}></div>
    <button ${{'@disabled': '!canUndo', onclick: 'onUndo'}}>Undo changes</button>
    <button accent ${{'@disabled': '!canSave', onclick: 'onSave'}}>${icon('save')}Save</button>
  </footer>
</dialog>
`;
