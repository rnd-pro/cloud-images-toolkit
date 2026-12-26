import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-edit-panel {
  details[hidden] {
    display: none;
  }

  h4 {
    margin: 0;
    font-size: var(--text-min);
    font-weight: 400;
    line-height: 16px;
    color: var(--color-quiet);
  }

  [ratios] {
    display: grid;
    grid-template-columns: 1fr 1.3fr 1fr 1fr 1fr;
    gap: var(--gap-min);

    button {
      padding: 0;
    }
  }

  button[icon] {
    width: 42px;
    padding: 0;

    span {
      margin: 0;
      transform: none;
    }
  }

  button[reset] {
    margin-left: auto;
  }
}
`;
