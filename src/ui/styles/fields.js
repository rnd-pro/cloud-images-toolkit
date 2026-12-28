import { css } from '@symbiotejs/symbiote';

// A select can't contain an icon element: this is the icon keyboard_arrow_down
const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960' fill='%23eee'%3E%3Cpath d='M480-344 240-584l56-56 184 184 184-184 56 56-240 240Z'/%3E%3C/svg%3E")`;

export const FIELDS_CSS = css`
cit-ui {
  input,
  textarea,
  select {
    height: var(--ui-size);
    min-width: var(--ui-size);
    border: none;
    background-color: var(--color-1);
    color: var(--color-2);
    font: inherit;
    font-size: var(--text-mid);
    padding: 0 12px;
    border-radius: var(--radius-min);
  }

  input,
  textarea {
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
    border-bottom: 1px solid rgba(255, 255, 255, .4);
    width: 100%;

    &:focus {
      outline: none;
      border-bottom: 1px solid currentColor;
    }
  }

  textarea {
    field-sizing: content;
    height: auto;
    min-height: var(--ui-size);
    max-height: 200px;
    padding-top: 7px;
    padding-bottom: 6px;
    line-height: 18px;
    resize: none;
  }

  input[type='search'] {
    appearance: none;
  }

  input[type='number'] {
    color-scheme: dark;
  }

  input[type='range'] {
    appearance: none;
    margin: 0;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;

    &::-webkit-slider-runnable-track {
      height: 2px;
      border-radius: 2px;
      background-color: rgba(0, 0, 0, .5);
    }

    &::-webkit-slider-thumb {
      appearance: none;
      width: 12px;
      height: 12px;
      margin-top: -5px;
      border-radius: 50%;
      background-color: rgb(204, 204, 204);
    }

    &::-moz-range-track {
      height: 2px;
      border-radius: 2px;
      background-color: rgba(0, 0, 0, .5);
    }

    &::-moz-range-thumb {
      width: 12px;
      height: 12px;
      border: none;
      border-radius: 50%;
      background-color: rgb(204, 204, 204);
    }

    &:focus-visible {
      outline: 2px solid var(--color-value);
    }
  }

  input[type='checkbox'],
  input[type='radio'] {
    appearance: none;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: var(--ui-size);
    /* The place in the layout is as wide as the visible part */
    margin: 0 -8px;
    border: none;
    padding: 0;
    background: none;
    color: #000;
    cursor: pointer;

    &::before {
      content: '';
      grid-area: 1 / 1;
      box-sizing: border-box;
      width: 16px;
      height: 16px;
      border-radius: 3px;
      background-color: var(--bg-well);
      font: 600 14px/16px 'Material Symbols Outlined';
      text-align: center;
    }

    &:checked::before {
      background-color: var(--color-accent);
    }

    &:focus-visible::before {
      outline: 2px solid var(--color-value);
    }
  }

  input[type='checkbox']:not([switch]):checked::before {
    content: 'check';
  }

  input[type='radio'] {
    &::before {
      border-radius: 50%;
    }

    &:checked::before {
      border: 5px solid var(--color-accent);
      background-color: #000;
    }
  }

  input[switch] {
    margin: 0;

    &::before {
      width: 100%;
      border-radius: 8px;
    }

    &::after {
      content: '';
      grid-area: 1 / 1;
      justify-self: start;
      width: 12px;
      height: 12px;
      margin-left: 2px;
      border-radius: 50%;
      background-color: rgb(170, 170, 170);
      transition: translate .2s;
    }

    &:checked {
      &::before {
        background-color: var(--bg-well);
      }

      &::after {
        translate: 16px 0;
        background-color: var(--color-accent);
      }
    }
  }

  select {
    appearance: none;
    padding-right: 26px;
    background: var(--color-1) ${CHEVRON} no-repeat right 4px center / var(--icon-size-min);

    &:focus {
      outline: none;
    }
  }
}
`;
