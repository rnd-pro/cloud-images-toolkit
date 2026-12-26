import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-problems {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-bottom: var(--gap-mid);

  > [empty-state] {
    flex: 1;
  }

  [bar] {
    width: 240px;
    height: 3px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--color-accent) var(--progress), rgba(255, 255, 255, .2) 0);
  }

  cit-problem-group {
    display: block;

    cit-image-grid > div {
      left: 14px;
      justify-content: start;
    }
  }

  cit-problem-group > header,
  cit-not-checked {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 14px 14px 0;
    font-size: 14px;

    b {
      font-weight: 400;
      color: var(--color-value);
    }

    small {
      flex: 1;
      color: var(--color-quiet);
      font-size: var(--text-min);
      overflow-wrap: anywhere;
    }
  }
}
`;
