import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-timeline {
  --frame-height: 64px;

  display: contents;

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
