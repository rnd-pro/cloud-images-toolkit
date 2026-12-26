import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const DATA_FIELD_TPL = html`
<div key>{{key}}</div>
<div value ref="value"></div>
<button round ${{onclick: 'onRemove'}} title="Remove">${icon('close')}</button>
`;

export const DATA_EDITOR_TPL = html`
<div fields itemize="fields" item-tag="cit-data-field"></div>
<div new-field ${{oninput: 'onNewFieldInput', onchange: 'onNewFieldInput'}}>
  <input ref="name" type="text" placeholder="New field" ${{'@hidden': 'isArray'}}>
  <select ref="type" title="Type">
    <option>String</option>
    <option>Number</option>
    <option>Boolean</option>
    <option>Object</option>
    <option>Array</option>
  </select>
  <button ${{onclick: 'onAdd'}}>Add</button>
</div>
`;
