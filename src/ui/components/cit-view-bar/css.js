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
    width: var(--ui-size-min);
    height: var(--ui-size-min);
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
    min-width: 24px;
    white-space: nowrap;

    &:not(:first-child)::before {
      content: 'chevron_right';
      font: 300 var(--icon-size-min)/1 'Material Symbols Outlined';
      color: var(--color-quiet);
    }

    span {
      overflow: hidden;
      text-overflow: ellipsis;
      padding: 4px;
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
    display: flex;
    align-items: center;
    flex: 0 1 180px;
    height: var(--ui-size-min);
    padding-left: 6px;
    background-color: var(--bg-well);
    border-radius: var(--radius-min);

    > span {
      font-size: var(--icon-size-min);
      color: var(--color-quiet);
    }

    input {
      height: 100%;
      padding: 0 6px;
      background: none;
      border: none;
    }
  }

  [tools] {
    display: flex;
  }

  [switch] {
    display: flex;
    padding: var(--gap-min);
    background-color: var(--bg-well);
    border-radius: var(--radius-min);

    &[hidden] {
      display: none;
    }

    button {
      height: calc(var(--ui-size-min) - var(--gap-min) * 2);
      padding: 0 10px;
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
    height: var(--ui-size-min);
    background-color: var(--bg-panel);

    &[current] {
      background-color: var(--color-2);
      color: var(--color-1);
    }
  }

  [grounds] {
    display: flex;
    gap: 6px;

    &[hidden] {
      display: none;
    }

    button {
      width: var(--icon-size-min);
      height: var(--icon-size-min);
      padding: 0;
      border: 1px solid rgba(0, 0, 0, .5);

      &[current] {
        outline: 2px solid var(--color-accent);
        outline-offset: 1px;
      }

      &[ground='dark'] {
        background: var(--ground-dark);
      }

      &[ground='grey'] {
        background: var(--ground-grey);
      }

      &[ground='checker'] {
        background: var(--ground-checker);
      }

      &[ground='light'] {
        background: var(--ground-light);
      }
    }
  }

  input[type='range'] {
    width: 90px;
    min-width: 0;
  }
}
`;
