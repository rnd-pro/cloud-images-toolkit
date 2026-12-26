import { css } from '@symbiotejs/symbiote';
import { CARD } from '../../storyMap.js';

export const styles = css`
cit-story-map {
  display: block;
  position: relative;
  overflow: hidden;
  min-height: 0;
  touch-action: none;
  user-select: none;
  font-size: var(--text-min);

  &[hidden] {
    display: none;
  }

  &[movable] {
    cursor: grab;

    &:active {
      cursor: grabbing;
    }
  }

  &[linking] {
    cursor: crosshair;
  }

  [map] {
    position: absolute;
    top: 0;
    left: 0;
    width: 0;
    height: 0;
    transform-origin: 0 0;
  }

  svg {
    position: absolute;
    top: 0;
    left: 0;
    width: 1px;
    height: 1px;
    overflow: visible;
    fill: none;
    stroke: rgba(0, 0, 0, .45);
    stroke-width: 1.5px;

    &[over] {
      pointer-events: none;
    }
  }

  [line] {
    pointer-events: stroke;
    cursor: pointer;

    [area] {
      stroke: transparent;
      stroke-width: 12px;
    }

    &:hover,
    &[to] {
      stroke: rgba(255, 255, 255, .55);
    }

    &[from] {
      stroke: rgb(20, 170, 210);
      stroke-width: 2px;
    }

    &[broken] {
      stroke: var(--color-warning);

      [way] {
        stroke-dasharray: 4 4;
      }
    }

    &[current] {
      stroke-width: 3px;
    }
  }

  circle {
    fill: rgb(43, 200, 240);
    stroke: rgba(0, 0, 0, .5);

    &[unplaced] {
      fill: var(--color-warning);
      stroke: rgb(0, 0, 0);
    }
  }

  [over] path {
    stroke: rgb(43, 200, 240);
    stroke-width: 2px;
    stroke-dasharray: 5 4;
  }

  [lost] {
    position: absolute;
    margin: -20px 0 0 var(--gap-min);
    white-space: nowrap;
    color: var(--color-quiet);
  }

  [card] {
    position: absolute;
    width: ${CARD.width}px;
    height: ${CARD.height}px;
    padding: ${CARD.edge}px;
    background-color: var(--color-1);
    border-radius: var(--radius-mid);
    box-shadow: 0 2px 6px rgba(0, 0, 0, .35);
    line-height: 15px;
    cursor: pointer;

    &[current] {
      box-shadow: var(--shadow-selected);
    }

    cit-scene-picture {
      height: ${CARD.pictureHeight}px;
    }

    > div {
      display: flex;
      align-items: center;
      gap: 4px;
      margin: 4px var(--gap-min) 0;

      > span:first-child {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    small {
      font-size: 11px;
      color: var(--color-quiet);
    }

    > small {
      display: block;
      margin: 0 var(--gap-min);
      line-height: 13px;
    }

    [mark] {
      height: 15px;
      color: var(--color-warning);

      &[hidden] {
        display: none;
      }

      span {
        font-size: 15px;
      }
    }
  }

  &[linking] [card] {
    cursor: crosshair;
  }

  [target] [card] {
    box-shadow: 0 0 0 2px var(--color-accent);
  }
}
`;
