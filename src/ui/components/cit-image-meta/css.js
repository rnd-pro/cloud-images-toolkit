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

    > div {
      display: contents;
    }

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

  cit-tag {
    display: flex;
    max-width: 100%;
    height: var(--row-size);
    background-color: var(--color-1);
    border-radius: var(--radius-min);
    font-size: var(--text-min);

    button {
      height: 100%;
      padding: 0 4px;

      &[add] {
        display: block;
        min-width: 0;
        padding: 0 0 0 8px;
        overflow: hidden;
        text-overflow: ellipsis;

        &[disabled] {
          opacity: 1;
        }
      }

      &[remove] span {
        margin: 0;
        transform: none;
        font-size: 14px !important;
        opacity: .6;
      }
    }

    small {
      margin-left: 6px;
      font-size: inherit;
      opacity: .6;
    }
  }
}
`;
