import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-image-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--gap-mid);

  [tags] {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-min);
    width: 100%;

    input {
      flex: 1 1 90px;
      width: 90px;
      height: var(--row-size);
      padding: 0 8px;
      font-size: var(--text-min);
      border-radius: var(--radius-min);
      border-bottom: none;

      &::-webkit-calendar-picker-indicator {
        display: none !important;
      }
    }
  }

  [suggested] {
    font-size: var(--text-min);
    line-height: 16px;
    color: var(--color-value);

    &[hidden] {
      display: none;
    }
  }
}
`;
