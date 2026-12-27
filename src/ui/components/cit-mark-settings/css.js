import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-mark-settings {
  display: grid;
  gap: var(--gap-mid);
  font-size: var(--text-min);

  [kinds] {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--gap-min);
  }

  [picture] {
    display: flex;
    align-items: center;
    gap: var(--gap-mid);

    img {
      width: 42px;
      height: var(--ui-size);
      object-fit: contain;
      background: var(--ground);
      border-radius: var(--radius-min);
    }

    span {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: var(--color-value);
    }
  }

  [place-row] {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  [places] {
    display: grid;
    grid-template-columns: repeat(3, 24px);
    gap: var(--gap-min);

    button[place] {
      height: 16px;
      padding: 0;
      border-radius: 2px;

      &:hover {
        background-color: var(--color-4);
      }

      &[toggle-on] {
        border: none;
        background-color: var(--color-accent);
      }
    }
  }

  > [hidden],
  [picture] img[hidden] {
    display: none;
  }
}
`;
