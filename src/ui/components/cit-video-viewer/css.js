import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-video-viewer {
  [picture] {
    cursor: pointer;
  }

  &[movable] [picture] {
    cursor: inherit;
  }

  [subtitles] {
    position: absolute;
    inset: 0;
    container-type: size;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 0 5% min(4%, 40px);
    pointer-events: none;

    span {
      padding: .15em .5em;
      background-color: rgba(0, 0, 0, .75);
      border-radius: var(--radius-min);
      color: #fff;
      font-size: clamp(11px, 5cqmin, 48px);
      line-height: 1.35;
      text-align: center;
      white-space: pre-line;

      &:empty {
        display: none;
      }
    }
  }

  iframe {
    position: absolute;
    inset: 0;
    margin: auto;
    width: min(100cqw - 20px, (100cqh - 20px) * var(--ratio));
    aspect-ratio: var(--ratio);
    border: none;

    &[hidden] {
      display: none;
    }
  }

  [empty-state] {
    height: 100%;
    padding: 20px;
    text-align: center;
  }
}
`;
