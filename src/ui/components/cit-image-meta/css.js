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
    gap: 4px;
    width: 100%;

    input {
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
