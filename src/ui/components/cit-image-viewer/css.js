import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-image-viewer {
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

    img {
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  [broken] {
    display: grid;
    place-items: center;
    height: 100%;
    color: var(--color-quiet);

    &[hidden] {
      display: none;
    }
  }

  &:has(cit-version-compare:not([hidden])) {
    [picture] {
      clip-path: inset(0 0 0 calc(var(--divider) - var(--x)));
    }

    [broken] {
      margin-left: var(--divider);
    }
  }
}
`;
