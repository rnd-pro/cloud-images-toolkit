import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-timeline {
  --frame-height: 64px;

  display: contents;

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
}
`;
