import { html } from '@symbiotejs/symbiote';
import { icon } from '../../icon.js';

export const template = html`
<details toolbar block="crop" ${{'@inert': 'isLocked', '@hidden': '!isCropping'}}>
  <summary>Crop and rotate</summary>
  <div ratios ${{onclick: 'onRatioClick'}}>
    <button ratio="">Free</button>
    <button ratio="original">Original</button>
    <button ratio="1:1">1:1</button>
    <button ratio="4:3">4:3</button>
    <button ratio="16:9">16:9</button>
  </div>
  <cit-setting-list ${{'$.settings': 'angleSettings', '$.onChange': 'onSetting'}}></cit-setting-list>
  <div controls>
    <button icon title="Rotate left" ${{onclick: 'onTurnLeft'}}>${icon('rotate_left')}</button>
    <button icon title="Rotate right" ${{onclick: 'onTurnRight'}}>${icon('rotate_right')}</button>
    <button ${{onclick: 'onMirror'}}>${icon('flip')}Mirror</button>
    <button icon title="Swap the sides of the frame" ${{onclick: 'onSidesSwap'}}>${icon('crop_rotate')}</button>
    <button reset ${{'@disabled': '!canResetCrop', onclick: 'onCropReset'}}>Reset</button>
  </div>
  <cit-facts ${{'$.facts': 'sizeFacts'}}></cit-facts>
</details>

<details toolbar block="light" ${{'@inert': 'isLocked', '@hidden': '!isLighting'}}>
  <summary>Light and color</summary>
  <cit-histogram ${{'$.levels': 'levels'}}></cit-histogram>
  <h4>Light</h4>
  <cit-setting-list ${{'$.settings': 'toneSettings', '$.onChange': 'onLightSetting'}}></cit-setting-list>
  <h4>Color</h4>
  <cit-setting-list ${{'$.settings': 'colorSettings', '$.onChange': 'onLightSetting'}}></cit-setting-list>
  <h4>Detail</h4>
  <cit-setting-list ${{'$.settings': 'detailSettings', '$.onChange': 'onLightSetting'}}></cit-setting-list>
  <div controls>
    <button ${{onclick: 'onAuto'}}>${icon('auto_fix_high')}Auto</button>
    <button reset ${{'@disabled': '!canResetLight', onclick: 'onLightReset'}}>Reset</button>
  </div>
</details>

<details toolbar block="mark" ${{'@inert': 'isLocked', '@hidden': '!isMarking'}}>
  <summary>Watermark</summary>
  <cit-mark-settings></cit-mark-settings>
</details>

<cit-edits ${{'@inert': 'isLocked'}}></cit-edits>

<details toolbar block="edited-file" ${{'@inert': 'isLocked'}}>
  <summary>File</summary>
  <cit-setting-list ${{'@hidden': '!hasQuality', '$.settings': 'fileSettings', '$.onChange': 'onSetting'}}></cit-setting-list>
  <div note ${{'@hidden': '!fileNote'}}>{{fileNote}}</div>
  <button ${{onclick: '^onSaveAsOpen'}}>${icon('add')}Save as new image</button>
</details>
`;
