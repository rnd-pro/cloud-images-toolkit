import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-widget-strip {
  display: contents;

  &[hidden] {
    display: none;
  }

  [strip] {
    --card-width: 96px;

    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-min);
    padding: var(--gap-min) var(--gap-mid) var(--gap-mid);
    background-color: var(--bg-panel);
    border-top: var(--edge-light);
    border-bottom: var(--edge-dark);
    border-radius: var(--radius-mid);

    &[captions] {
      --card-width: 132px;
    }

    &[hidden] {
      display: none;
    }

    &:not([captions]) input {
      display: none;
    }
  }

  header {
    display: flex;
    align-items: center;
    font-size: var(--text-min);
    color: var(--color-quiet);

    > span {
      margin-right: auto;
    }

    b {
      font-weight: 400;
      color: var(--color-value);
    }

    button {
      background: none;

      span {
        font-size: var(--icon-size-min);
      }
    }
  }

  [line] {
    display: flex;
    gap: var(--gap-mid);
    position: relative;
    padding: 2px;
    overflow-x: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, .25) transparent;

    > button {
      flex: none;
      width: 60px;
      height: auto;
      min-height: 72px;
      background-color: var(--bg-well);

      span {
        margin: 0;
        transform: none;
      }
    }
  }

  [cards] {
    display: flex;
    gap: var(--gap-mid);

    &:empty {
      display: none;
    }
  }

  [card] {
    width: var(--card-width);
    background-color: var(--bg-well);
    border-radius: var(--radius-min);
    overflow: hidden;

    &[selected] {
      box-shadow: var(--shadow-selected);
    }

    input {
      height: var(--row-size);
      padding: 0 6px;
      border: none;
      background: none;
      font-size: var(--text-min);
    }
  }

  [picture] {
    position: relative;
    height: 72px;
    cursor: grab;

    cit-preview {
      height: 100%;
    }

    small {
      position: absolute;
      left: 4px;
      top: 4px;
      padding: 1px 4px;
      border-radius: var(--radius-min);
      background-color: rgba(0, 0, 0, .6);
      color: var(--color-text);
      font-size: 10px;
      line-height: 12px;
    }
  }

  [mark] {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    margin-left: -1px;
    background-color: var(--color-accent);
    pointer-events: none;

    &[hidden] {
      display: none;
    }
  }
}
`;
