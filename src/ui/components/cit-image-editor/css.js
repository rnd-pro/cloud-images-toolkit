import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-image-editor {
  display: block;
  position: relative;
  container-type: size;
  overflow: hidden;
  background-color: var(--bg-view);
  touch-action: none;
  user-select: none;

  &[hidden] {
    display: none;
  }

  &[movable] {
    cursor: grab;

    &:active {
      cursor: grabbing;
    }
  }

  [picture],
  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  [picture] {
    --cut-left: var(--x);
    --cut-right: calc(100cqw - var(--x) - var(--width));
    clip-path: inset(var(--y) var(--cut-right) calc(100cqh - var(--y) - var(--height)) var(--cut-left));

    > * {
      position: absolute;
      top: 0;
      left: 0;
      max-width: none;
      background: var(--ground);
    }
  }

  &:not([lit]) [result],
  &[lit]:not([comparing]) [picture]:not([result]),
  &:not([comparing]) cit-divider {
    display: none;
  }

  &[lit][comparing] {
    [result] {
      --cut-left: max(var(--x), var(--divider));
    }

    [picture]:not([result]) {
      --cut-right: max(100cqw - var(--x) - var(--width), 100cqw - var(--divider));
    }
  }

  [result] canvas {
    position: absolute;
    top: 0;
    left: 0;
    transform-origin: 0 0;
  }

  &[comparing] cit-mark-layer {
    clip-path: inset(0 0 0 var(--divider));
  }

  &[cropping] [picture] {
    clip-path: none;
  }

  path {
    fill: rgba(0, 0, 0, .6);
  }

  &:not([cropping]) {
    svg,
    [frame] {
      display: none;
    }
  }

  [frame] {
    position: absolute;
    outline: 1px solid rgba(255, 255, 255, .8);

    &:not([whole]) {
      cursor: move;
    }

    &::before,
    &::after {
      content: '';
      position: absolute;
      inset: 0 33.33%;
      border: 0 solid rgba(255, 255, 255, .3);
      border-width: 0 1px;
      pointer-events: none;
    }

    &::after {
      inset: 33.33% 0;
      border-width: 1px 0;
    }
  }

  [handle] {
    position: absolute;
    width: 28px;
    height: 28px;
    transform: translate(-50%, -50%);

    &[handle^='-1'] {
      left: 0;
    }

    &[handle^='0'] {
      left: 50%;
      width: 100%;
      height: 14px;
      cursor: ns-resize;
    }

    &[handle^='1'] {
      left: 100%;
    }

    &[handle$=' -1'] {
      top: 0;
    }

    &[handle$=' 0'] {
      top: 50%;
      width: 14px;
      height: 100%;
      cursor: ew-resize;
    }

    &[handle$=' 1'] {
      top: 100%;
    }

    &[handle='-1 -1'],
    &[handle='1 1'] {
      cursor: nwse-resize;
    }

    &[handle='1 -1'],
    &[handle='-1 1'] {
      cursor: nesw-resize;
    }

    &[handle='1 -1'] {
      transform: translate(-50%, -50%) scaleX(-1);
    }

    &[handle='-1 1'] {
      transform: translate(-50%, -50%) scaleY(-1);
    }

    &[handle='1 1'] {
      transform: translate(-50%, -50%) scale(-1);
    }

    &:not([handle^='0'], [handle$=' 0'])::before {
      content: '';
      position: absolute;
      top: 12px;
      left: 12px;
      width: 16px;
      height: 16px;
      border: solid rgb(255, 255, 255);
      border-width: 3px 0 0 3px;
    }
  }
}
`;
