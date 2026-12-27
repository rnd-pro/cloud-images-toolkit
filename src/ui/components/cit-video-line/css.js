import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-video-line {
  --marks-height: 18px;
  --film-height: 44px;
  --subtitles-height: 0px;

  display: contents;

  [note] {
    padding-top: 8px;
  }

  [player] {
    > span {
      margin-right: auto;
    }

    button[shown] {
      color: var(--color-value);
    }
  }

  [line] {
    position: relative;
    height: calc(var(--marks-height) + var(--film-height) + var(--subtitles-height));
    cursor: pointer;
    touch-action: none;
    user-select: none;

    &[hidden] {
      display: none;
    }

    &[with-subtitles] {
      --subtitles-height: 10px;
    }
  }

  [subtitles] span {
    position: absolute;
    bottom: 0;
    height: 7px;
    min-width: 2px;
    border-right: 1px solid transparent;
    border-radius: 2px;
    background: var(--color-value) content-box;

    &:hover {
      background-color: var(--color-2);
    }
  }

  [marks] span {
    position: absolute;
    top: 0;
    height: var(--marks-height);
    padding-left: 4px;
    border-left: 1px solid rgba(255, 255, 255, .25);
    line-height: 14px;
    font-variant-numeric: tabular-nums;
    pointer-events: none;
  }

  canvas {
    position: absolute;
    top: var(--marks-height);
    width: 100%;
    height: var(--film-height);
    background-color: var(--bg-well);
    border-radius: var(--radius-min);
  }

  [playhead],
  [flag] {
    position: absolute;
    top: var(--marks-height);
    bottom: var(--subtitles-height);
    width: 2px;
    margin-left: -1px;
  }

  [playhead] {
    top: calc(var(--marks-height) - 4px);
    bottom: -4px;
    left: calc(var(--position) * 100%);
    background-color: var(--color-value);
    box-shadow: 0 0 0 1px rgba(0, 0, 0, .4);
    pointer-events: none;
  }

  button[flag] {
    left: calc(var(--flag) * 100%);
    height: auto;
    padding: 0;
    border-radius: 0;
    background-color: var(--color-accent);
    transform: none;

    span {
      position: absolute;
      top: 0;
      left: 0;
      margin: 0;
      transform: none;
      color: #000;
      background-color: var(--color-accent);
      border-radius: 0 0 var(--radius-min);
      font-size: 14px !important;
    }
  }
}
`;
