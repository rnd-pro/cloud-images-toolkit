import { css } from '@symbiotejs/symbiote';

export const TOKENS_CSS = css`
:root {
  --color-1: rgb(33, 33, 33);
  --color-2: rgb(238, 238, 238);
  --color-4: rgb(102, 102, 102);
  --color-text: rgba(255, 255, 255, .8);
  --color-quiet: rgba(255, 255, 255, .5);

  --color-accent: rgb(255, 221, 0);
  --color-value: rgba(0, 200, 255, .8);
  --color-current: rgb(0, 255, 0);
  --color-warning: rgb(255, 108, 32);
  --color-folder: rgb(190, 166, 0);

  --bg-view: rgb(77, 77, 77);
  --bg-panel: rgba(255, 255, 255, .1);
  --bg-active: rgba(255, 255, 255, .12);
  --bg-shade: rgba(0, 0, 0, .2);
  --bg-well: rgba(0, 0, 0, .4);

  --ground-dark: var(--color-1);
  --ground-grey: var(--bg-view);
  --ground-checker: repeating-conic-gradient(rgb(58, 58, 58) 0 25%, rgb(68, 68, 68) 0 50%) 0 0 / 16px 16px;
  --ground-light: var(--color-2);

  --edge-light: 1px solid rgba(255, 255, 255, .1);
  --edge-dark: 2px solid rgba(0, 0, 0, .6);
  --shadow-view: inset 0 0 16px 0 rgba(0, 0, 0, .6);
  --shadow-selected: 0 0 0 2px rgba(0, 200, 255, .6);
  --shadow-popup: 0 4px 16px rgba(0, 0, 0, .5);

  --gap-min: 2px;
  --gap-mid: 10px;
  --gap-max: 20px;

  --radius-min: 4px;
  --radius-mid: 6px;
  --radius-max: 10px;

  --text-min: 12px;
  --text-mid: 13px;

  --ui-size: 32px;
  --ui-size-min: 26px;
  --row-size: 24px;
  --icon-size: 24px;
  --icon-size-min: 18px;

  --tree-width: 200px;
  --details-width: 320px;
}
`;
