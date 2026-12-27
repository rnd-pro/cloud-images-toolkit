import { css } from '@symbiotejs/symbiote';

/** The place of an opened image or video. `StageView` moves the picture */
export const STAGE_CSS = css`
cit-image-viewer,
cit-video-viewer {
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

  [picture] {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--width);
    height: var(--height);
    transform: translate(var(--x), var(--y));
    background: var(--ground);

    img,
    video {
      display: block;
      width: 100%;
      height: 100%;
    }
  }
}
`;
