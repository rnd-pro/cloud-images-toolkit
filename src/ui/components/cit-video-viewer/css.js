import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-video-viewer {
  [picture] {
    cursor: pointer;
  }

  &[movable] [picture] {
    cursor: inherit;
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
