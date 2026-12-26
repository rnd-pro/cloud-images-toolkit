import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-timeline {
  --frame-height: 64px;

  display: contents;

  [timeline] {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-min);
    padding: var(--gap-min) var(--gap-mid) var(--gap-mid);
    background-color: var(--bg-panel);
    border-top: var(--edge-light);
    border-bottom: var(--edge-dark);
    border-radius: var(--radius-mid);
    color: var(--color-quiet);
    font-size: var(--text-min);

    &[hidden] {
      display: none;
    }
  }

  [player] {
    display: flex;
    align-items: center;

    button {
      background: none;

      span {
        font-size: var(--icon-size-min);
      }
    }

    > span {
      margin-left: var(--gap-mid);
      font-variant-numeric: tabular-nums;
    }

    b {
      font-weight: 400;
      color: var(--color-value);
    }
  }

  [track] {
    position: relative;
    height: var(--frame-height);
    cursor: pointer;
    touch-action: none;
    user-select: none;
  }

  [frames] {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    height: 100%;
    background-color: var(--bg-well);
    border-radius: var(--radius-min);
    overflow: hidden;
  }

  cit-preview {
    height: var(--frame-height);
    padding: 2px;
    pointer-events: none;
  }

  [current] {
    position: absolute;
    top: 0;
    left: calc(var(--position) * (100% - var(--frame-width)));
    width: var(--frame-width);
    background-color: var(--color-1);
    border-radius: var(--radius-min);
    box-shadow: var(--shadow-selected);
    overflow: hidden;
  }

  [film] [frames] {
    background: var(--ground);
  }

  [film] cit-preview {
    padding: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 0;
    }
  }
}
`;
