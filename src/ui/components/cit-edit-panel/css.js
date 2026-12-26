import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-edit-panel {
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
