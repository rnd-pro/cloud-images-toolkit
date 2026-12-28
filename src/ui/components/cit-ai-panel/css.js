import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-ai-panel {
  display: none;

  &[active]:not([hidden]) {
    display: contents;
  }

  textarea {
    display: block;
    min-height: 96px;
    max-height: 260px;
  }

  [references] {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--gap-min);

    > div {
      display: contents;
    }

    > button {
      height: 48px;
      padding: 0;

      span {
        margin: 0;
        transform: none;
      }
    }

    cit-ai-reference {
      display: block;
      position: relative;

      cit-preview {
        height: 48px;

        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
      }

      button {
        position: absolute;
        top: 0;
        right: 0;
        background: none;
        opacity: 0;

        span {
          padding: 2px;
          border-radius: 50%;
          background-color: var(--color-1);
          font-size: 14px;
        }
      }

      &:hover button,
      button:focus-visible {
        opacity: 1;
      }
    }
  }

  [start] {
    display: flex;
    align-items: center;
    justify-content: space-between;

    > button {
      margin-left: auto;
    }
  }

  [problem] {
    display: grid;
    justify-items: start;
    gap: var(--gap-mid);

    &[hidden] {
      display: none;
    }
  }

  [error] {
    color: var(--color-warning);
    font-size: var(--text-min);
    line-height: 16px;
    overflow-wrap: anywhere;

    &[hidden] {
      display: none;
    }
  }

  cit-navigator {
    height: 200px;
    background: var(--ground);
    border-radius: var(--radius-min);

    &[openable] {
      cursor: zoom-in;
    }

    img {
      background: none;
    }
  }
}
`;
