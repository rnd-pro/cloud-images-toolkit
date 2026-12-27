import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-suggest-texts {
  position: absolute;

  dialog {
    width: 760px;

    > div {
      padding: 0 16px;
    }
  }

  [all] {
    display: flex;
    align-items: center;
    gap: 16px;
    height: 40px;
    font-size: var(--text-min);
    cursor: pointer;
  }

  cit-suggest-row {
    display: grid;
    grid-template-columns: 182px minmax(0, 1fr);
    gap: 16px;
    padding: var(--gap-mid) 0;
    border-top: var(--edge-light);

    label {
      display: grid;
      grid-template-columns: 16px 150px;
      gap: 16px;
      align-items: center;
      align-self: start;
      cursor: pointer;
    }

    cit-preview {
      height: 112px;
      background-color: var(--color-1);
      border-radius: var(--radius-min);
      overflow: hidden;
    }

    [info] {
      display: flex;
      flex-direction: column;
      gap: var(--gap-min);
      min-width: 0;
      font-size: var(--text-min);
      line-height: 18px;
      color: var(--color-quiet);

      > div:empty,
      > [hidden] {
        display: none;
      }

      [name] {
        overflow-wrap: anywhere;
        font-size: var(--text-mid);
        color: var(--color-2);
      }

      [error] {
        color: var(--color-warning);
        overflow-wrap: anywhere;
      }

      [tags] {
        display: flex;
        flex-wrap: wrap;
        gap: var(--gap-min);

        cit-tag {
          color: var(--color-2);
        }
      }

      textarea {
        width: 100%;
        font-size: var(--text-mid);
      }

      b {
        margin-left: 4px;
      }
    }
  }
}
`;
