import { css } from '@symbiotejs/symbiote';

// A select can't contain an icon element: this is the icon keyboard_arrow_down
const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 -960 960 960' fill='%23eee'%3E%3Cpath d='M480-344 240-584l56-56 184 184 184-184 56 56-240 240Z'/%3E%3C/svg%3E")`;

export const FIELDS_CSS = css`
cit-ui {
  input,
  textarea {
    height: var(--ui-size);
    min-width: var(--ui-size);
    border: none;
    background-color: var(--color-1);
    color: var(--color-2);
    font: inherit;
    padding-left: 12px;
    padding-right: 12px;
    border-radius: var(--radius-min);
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
    padding-bottom: 7px;
    resize: none;
  }

  input[type='number'] {
    color-scheme: dark;
  }

  input[type='range'] {
    appearance: none;
    height: var(--icon-size-min);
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

  input[switch] {
    appearance: none;
    position: relative;
    width: 28px;
    min-width: 0;
    height: 16px;
    margin: 0;
    border: none;
    padding: 0;
    border-radius: 8px;
    background-color: var(--bg-well);
    cursor: pointer;

    &::before {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background-color: rgb(170, 170, 170);
      transition: translate .2s;
    }

    &:checked::before {
      translate: 12px 0;
      background-color: var(--color-accent);
    }

    &:focus-visible {
      outline: 2px solid var(--color-value);
    }
  }

  input[type='radio'] {
    appearance: none;
    flex-shrink: 0;
    width: 16px;
    min-width: 0;
    height: 16px;
    margin: 0;
    border: none;
    padding: 0;
    border-radius: 50%;
    background-color: var(--bg-well);
    cursor: pointer;

    &:checked {
      border: 5px solid var(--color-accent);
      background-color: #000;
    }

    &:focus-visible {
      outline: 2px solid var(--color-value);
    }
  }

  input[type='checkbox']:not([switch]) {
    appearance: none;
    display: grid;
    place-items: center;
    width: 16px;
    min-width: 0;
    height: 16px;
    margin: 0;
    border: none;
    padding: 0;
    border-radius: 3px;
    background-color: var(--bg-well);
    color: #000;
    cursor: pointer;

    &:checked {
      background-color: var(--color-accent);

      &::before {
        content: 'check';
        font: 600 14px/1 'Material Symbols Outlined';
      }
    }

    &:focus-visible {
      outline: 2px solid var(--color-value);
    }
  }

  select {
    appearance: none;
    height: var(--ui-size);
    border: none;
    background: var(--color-1) ${CHEVRON} no-repeat right 4px center / var(--icon-size-min);
    color: var(--color-2);
    font: inherit;
    padding-left: 12px;
    padding-right: 26px;
    border-radius: var(--radius-min);

    &:focus {
      outline: none;
    }
  }
}
`;
