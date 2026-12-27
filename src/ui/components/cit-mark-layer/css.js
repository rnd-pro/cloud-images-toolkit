import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-mark-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;

  &[hidden],
  [guide][hidden],
  &:not([movable]) :is([box], [guide]) {
    display: none;
  }

  canvas {
    position: absolute;
    top: 0;
    left: 0;
  }

  [guide] {
    position: absolute;

    &[guide='x'] {
      top: var(--y);
      left: calc(var(--x) + var(--guide));
      height: var(--height);
      border-left: 1px dashed var(--color-value);
    }

    &[guide='y'] {
      top: calc(var(--y) + var(--guide));
      left: var(--x);
      width: var(--width);
      border-top: 1px dashed var(--color-value);
    }
  }

  [box] {
    position: absolute;
    outline: 2px solid var(--color-value);
    pointer-events: auto;
    cursor: move;
  }

  [corner] {
    position: absolute;
    width: 24px;
    height: 24px;
    cursor: nwse-resize;

    &::before {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 8px;
      height: 8px;
      background-color: rgb(255, 255, 255);
      border: 2px solid rgb(0, 160, 204);
      border-radius: 50%;
      transform: translate(-50%, -50%);
    }

    &[corner^='-1'] {
      left: -12px;
    }

    &[corner^='1'] {
      right: -12px;
    }

    &[corner$=' -1'] {
      top: -12px;
    }

    &[corner$=' 1'] {
      bottom: -12px;
    }

    &[corner='1 -1'],
    &[corner='-1 1'] {
      cursor: nesw-resize;
    }
  }
}
`;
