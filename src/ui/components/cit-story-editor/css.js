import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-story-editor {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  position: relative;
  min-height: 0;
  background: var(--ground);

  &[hidden] {
    display: none;
  }

  > * {
    grid-area: 1 / 1;
  }

  [empty-state] button {
    background-color: var(--bg-panel);
  }

  [stage] {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    isolation: isolate;

    &[hidden] {
      display: none;
    }
  }

  [editing] ims-hotspots {
    &::part(spot) {
      transition: none;
      cursor: grab;
    }

    &[selected]::part(spot) {
      box-shadow: var(--shadow-selected);
    }

    &[pale]::part(spot) {
      opacity: .5;
    }
  }

  [place] {
    position: relative;
    cursor: crosshair;
    overflow: hidden;

    &[hidden] {
      display: none;
    }

    span {
      position: absolute;
      left: 18px;
      top: 14px;
      padding: 6px 10px;
      background-color: var(--color-1);
      border-radius: var(--radius-mid);
      box-shadow: var(--shadow-popup);
      color: var(--color-text);
      font-size: var(--text-min);
      white-space: nowrap;
      pointer-events: none;
    }

    &:not(:hover) span {
      visibility: hidden;
    }
  }
}
`;
