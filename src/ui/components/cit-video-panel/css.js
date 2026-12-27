import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-video-panel {
  display: none;

  &[active]:not([hidden]) {
    display: contents;
  }

  cit-preview[opened] {
    cursor: auto;
  }

  [error] {
    color: var(--color-warning);
    font-size: var(--text-min);
    line-height: 16px;

    &[hidden] {
      display: none;
    }
  }

  [note] {
    line-height: 16px;
  }

  a {
    display: inline-block;
    font-size: var(--text-min);
    color: var(--color-value);

    &[hidden] {
      display: none;
    }
  }

  [changed] {
    display: grid;
    justify-items: start;
    gap: var(--gap-mid);

    &[hidden] {
      display: none;
    }
  }

  [visibility] {
    flex-basis: 0;

    &[current]:not(:hover) {
      background-color: var(--bg-active);
      color: var(--color-value);
    }
  }
}
`;
