import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-spot-timeline {
  --frame-height: 40px;
  --names-width: 176px;
  --spot-row-size: 20px;

  display: contents;

  [strip] {
    position: relative;
    gap: 5px;
    padding-top: var(--gap-mid);
    user-select: none;
  }

  [head],
  cit-spot-row {
    display: grid;
    grid-template-columns: var(--names-width) minmax(0, 1fr);
    gap: 8px;
    align-items: center;
  }

  [label] {
    padding-left: 8px;
    font-variant-numeric: tabular-nums;

    b {
      font-weight: 400;
      color: var(--color-value);
    }
  }

  cit-film {
    width: var(--track-width);
    cursor: pointer;
    touch-action: none;

    &:not(:has(cit-preview)) {
      --frame-height: 20px;
    }
  }

  [rows] {
    display: grid;
    gap: 5px;
    max-height: 170px;
    overflow-y: auto;

    &:empty {
      display: none;
    }
  }

  [name] {
    display: flex;
    align-items: center;
    height: var(--spot-row-size);
    padding-left: 8px;
    border-radius: var(--radius-min);
    color: var(--color-text);
    cursor: pointer;

    > span {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    button {
      width: var(--spot-row-size);
      height: var(--spot-row-size);
      background: none;

      span {
        font-size: 14px;
      }
    }

    &[selected] {
      background-color: var(--bg-active);
    }

    &[off] > span {
      opacity: .5;
    }

    &:not(:hover, [selected], [off], :focus-within) button {
      visibility: hidden;
    }
  }

  [track] {
    position: relative;
    width: var(--track-width);
    height: 16px;
    background-color: var(--bg-well);
    border-radius: 3px;
    touch-action: none;
  }

  [bar] {
    position: absolute;
    top: 0;
    bottom: 0;
    background-color: rgba(255, 255, 255, .22);
    border-radius: 3px;
  }

  [edge] {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 5px;
    border-radius: 3px 0 0 3px;
    cursor: ew-resize;

    &:last-child {
      left: auto;
      right: 0;
      border-radius: 0 3px 3px 0;
    }

    &:hover {
      background-color: var(--color-2);
    }
  }

  [point] {
    position: absolute;
    top: 50%;
    width: 8px;
    height: 8px;
    margin: -4px;
    background-color: var(--color-2);
    rotate: 45deg;
    cursor: pointer;
  }

  [track][selected] {
    [bar] {
      background-color: rgba(0, 200, 255, .35);
    }

    [edge]:not(:hover) {
      background-color: var(--color-value);
    }

    [point][selected] {
      background-color: var(--color-value);
      outline: 2px solid var(--color-2);
    }
  }

  [playhead] {
    position: absolute;
    top: 6px;
    bottom: 6px;
    left: calc(var(--gap-mid) + var(--names-width) + 8px + var(--playhead) * var(--track-width));
    width: 1px;
    background-color: #fff;
    pointer-events: none;

    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: -4px;
      border: 4.5px solid transparent;
      border-top: 6px solid #fff;
      border-bottom: none;
    }
  }
}
`;
