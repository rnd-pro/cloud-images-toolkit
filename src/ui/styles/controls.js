import { css } from '@symbiotejs/symbiote';

export const CONTROLS_CSS = css`
cit-ui {
  .material-symbols-outlined {
    display: inline-block;
    font-family: 'Material Symbols Outlined';
    font-size: var(--icon-size);
    font-weight: 300;
    line-height: 1;
    letter-spacing: normal;
    text-transform: none;
    white-space: nowrap;
    direction: ltr;
    -webkit-font-smoothing: antialiased;
  }

  [controls] {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-min);

    &[grow] > * {
      flex-grow: 1;
      padding: 0 8px;
    }

    &[column] {
      width: 10px;
    }

    &[hidden] {
      display: none;
    }
  }

  [toolbar] {
    display: flex;
    flex-direction: column;
    gap: var(--gap-mid);
    background-color: var(--bg-panel);
    border-radius: var(--radius-mid);
    padding: var(--gap-mid);
    border-top: var(--edge-light);
    border-bottom: var(--edge-dark);

    &:not(details):before {
      content: attr(caption);
      display: block;
      font-size: var(--text-min);
      color: var(--color-quiet);
    }

    &[disabled] {
      opacity: .5;
      pointer-events: none;
      content-visibility: hidden;
    }

    &[hidden] {
      display: none;
    }

    pre {
      background-color: var(--bg-well);
      padding: var(--gap-mid);
      border-radius: var(--radius-min);
      overflow: auto;
      font-size: var(--text-min);
      color: var(--color-value);
      margin: 0;
      box-shadow: inset 0 0 20px 0 rgba(0, 200, 255, .1);
      border: 1px solid rgba(0, 200, 255, .3);

      &[wrap] {
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        max-height: 130px;
      }

      &[pale] {
        opacity: .5;
      }

      code {
        outline: none;
      }
    }

    [note] {
      font-size: var(--text-min);
      color: var(--color-quiet);
    }
  }

  [menu] {
    position-area: block-end span-inline-start;
    inset: auto;
    margin: var(--gap-min) 0;
    border: none;
    padding: var(--gap-min);
    min-width: 180px;
    background-color: var(--color-1);
    color: var(--color-2);
    border-radius: var(--radius-mid);
    box-shadow: var(--shadow-popup);

    button {
      display: flex;
      justify-content: flex-start;
      width: 100%;
    }

    hr {
      border: none;
      border-top: var(--edge-light);
      margin: var(--gap-min) 0;
    }
  }

  [thumbs] {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--gap-min);

    &[hidden] {
      display: none;
    }

    cit-preview {
      height: 48px;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }
  }

  dialog[window] {
    max-width: calc(100vw - 40px);
    max-height: calc(100vh - 80px);
    border: none;
    outline: none;
    padding: 0;
    overflow: hidden;
    background-color: var(--color-1);
    color: var(--color-2);
    border-radius: var(--radius-mid);
    box-shadow: 0 0 24px rgba(0, 0, 0, .6);

    &[open] {
      display: grid;
      grid-template: min-content minmax(0, 1fr) min-content / minmax(0, 1fr);
    }

    &::backdrop {
      background-color: rgba(0, 0, 0, .25);
      backdrop-filter: blur(6px);
    }

    b {
      font-weight: 400;
      color: var(--color-value);
    }

    > header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 8px 8px 16px;
    }

    [autofocus]:not(button) {
      outline: none;
    }

    > div {
      overflow: auto;
      background-color: var(--bg-panel);
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, .25) transparent;
    }

    > footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--gap-min);
      padding: 12px 16px;

      > div {
        margin-right: auto;
        font-size: var(--text-min);
        line-height: 16px;
        color: var(--color-quiet);
      }

      button:not([accent], [danger], :hover) {
        background-color: var(--bg-panel);
      }
    }
  }

  details[toolbar] {
    display: block;

    > summary {
      position: relative;
      display: flex;
      align-items: center;
      gap: 6px;
      height: var(--ui-size);
      /* The header takes 14px of the layout */
      margin: -9px 0;
      font-size: var(--text-min);
      color: var(--color-quiet);
      list-style: none;
      cursor: pointer;

      &::-webkit-details-marker {
        display: none;
      }

      &::after {
        content: 'chevron_right';
        margin-left: auto;
        font: 300 var(--icon-size-min)/1 'Material Symbols Outlined';
        transition: rotate .2s;
      }

      b {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        line-height: 16px;
        font-weight: 400;
        color: var(--color-value);
      }
    }

    &[open] > summary::after {
      rotate: 90deg;
    }

    > :not(summary, [hidden]) {
      margin-top: var(--gap-mid);
    }

    > cit-preview {
      height: 200px;
      background: var(--ground);
      border-radius: var(--radius-min);
      overflow: hidden;
      cursor: zoom-in;

      img {
        background: none;
      }
    }
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: var(--ui-size);
    border: none;
    background-color: var(--color-1);
    color: var(--color-2);
    font: inherit;
    padding-left: 12px;
    padding-right: 12px;
    border-radius: var(--radius-min);
    cursor: pointer;
    white-space: nowrap;
    transition: .2s;

    &[disabled] {
      opacity: .4;
      pointer-events: none;
    }

    &:active {
      transform: scale(.96);
    }

    &:not([round]) {
      &:hover {
        background-color: var(--color-2);
        color: var(--color-1);
      }

      span {
        font-size: var(--icon-size-min) !important;
        margin-right: 4px;
        transform: translateX(-4px);
        transition: .2s;

        &[right-icon] {
          transform: translateX(4px);
          margin-left: 4px;
        }
      }
    }

    &[round] {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--ui-size);
      height: var(--ui-size);
      border-radius: 50%;
      overflow: hidden;
      transition: .3s;

      &:hover {
        background-color: rgba(255, 255, 255, .2);
      }

      &[disabled] {
        opacity: .5;
        pointer-events: none;
      }

      &[message] {
        background-color: rgba(255, 255, 255, .4);
        color: #000;
      }

      &:not(:disabled)[current] {
        color: var(--color-current);
      }

      &:not(:disabled)[warning] {
        color: var(--color-warning);
      }
    }

    &[hidden] {
      display: none;
    }

    &[accent] {
      background-color: var(--color-accent);
      color: #000;
    }

    &[danger] {
      background-color: var(--color-warning);
      color: #000;
    }

    &:focus-visible {
      outline: 2px solid var(--color-value);
    }

    &[toggle-on] {
      background-color: transparent;
      color: var(--color-accent);
      border: 2px solid currentColor;

      span.material-symbols-outlined {
        transform: rotate(180deg);
      }
    }
  }
}
`;
