import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-view-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--gap-mid);
  padding: var(--gap-mid) var(--gap-mid) 0;
  color: var(--color-text);

  &[hidden] {
    display: none;
  }

  button[round] {
    background-color: transparent;
    color: inherit;

    span {
      font-size: var(--icon-size-min);
    }

    &[active] {
      color: var(--color-accent);
    }

    &[hidden] {
      display: none;
    }
  }

  [path] {
    display: flex;
    align-items: center;
    flex: 1 1 200px;
    min-width: 0;
  }

  [crumbs] {
    display: flex;
    min-width: 0;
    padding: 0 var(--gap-min);
  }

  cit-crumb {
    display: flex;
    align-items: center;
    min-width: var(--ui-size);
    white-space: nowrap;

    &:not(:first-child)::before {
      content: 'chevron_right';
      font: 300 var(--icon-size-min)/1 'Material Symbols Outlined';
      color: var(--color-quiet);
    }

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: var(--ui-size);
      padding: 0 4px;
      line-height: var(--ui-size);
      text-align: center;
      border-radius: var(--radius-min);
      cursor: pointer;

      &:hover {
        background-color: var(--bg-active);
      }
    }

    &:last-child {
      flex-shrink: 0;
      max-width: 100%;
      color: var(--color-2);
    }
  }

  [browsing] {
    display: contents;

    &[hidden] {
      display: none;
    }
  }

  [note] {
    margin-left: var(--gap-min);
    white-space: nowrap;
    color: var(--color-quiet);
    font-size: var(--text-min);
  }

  [zoom] {
    font-size: var(--text-min);
    font-variant-numeric: tabular-nums;
  }

  [search] {
    display: grid;
    align-items: center;
    flex: 0 1 180px;

    > * {
      grid-area: 1 / 1;
    }

    > span {
      z-index: 1;
      margin-left: 8px;
      font-size: var(--icon-size-min);
      color: var(--color-quiet);
      pointer-events: none;
    }

    input {
      padding-left: 32px;
    }
  }

  [tools] {
    display: flex;
  }

  [switch] {
    display: flex;
    background-color: var(--bg-well);
    border-radius: var(--radius-min);

    &[hidden] {
      display: none;
    }

    button {
      border: var(--gap-min) solid transparent;
      padding: 0 10px;
      background-clip: padding-box;
      font-size: var(--text-min);

      &:not([current], :hover) {
        background: none;
        color: var(--color-quiet);
      }

      &[current] {
        background-color: var(--bg-active);
        color: var(--color-2);
      }
    }
  }

  [test-run] {
    background-color: var(--bg-panel);

    &[current] {
      background-color: var(--color-2);
      color: var(--color-1);
    }
  }

  [grounds] {
    display: flex;

    &[hidden] {
      display: none;
    }

    button {
      width: var(--ui-size);
      padding: 0;

      &,
      &:hover {
        background: none;
      }

      &::before {
        content: '';
        box-sizing: border-box;
        width: var(--icon-size-min);
        height: var(--icon-size-min);
        border: 1px solid rgba(0, 0, 0, .5);
        border-radius: var(--radius-min);
        background: var(--button-ground);
      }

      &[current]::before {
        outline: 2px solid var(--color-accent);
        outline-offset: 1px;
      }

      &[ground='dark'] {
        --button-ground: var(--ground-dark);
      }

      &[ground='grey'] {
        --button-ground: var(--ground-grey);
      }

      &[ground='checker'] {
        --button-ground: var(--ground-checker);
      }

      &[ground='light'] {
        --button-ground: var(--ground-light);
      }
    }
  }

  input[type='range'] {
    width: 90px;
    min-width: 0;
  }
}
`;
