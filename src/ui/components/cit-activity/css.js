import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-activity {
  display: block;
  min-width: 0;

  &[hidden] {
    display: none;
  }

  [hidden] {
    display: none !important;
  }

  b {
    font-weight: 400;
    color: var(--color-value);
  }

  [bar] {
    width: 140px;
    min-width: 20px;
    height: 3px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--color-accent) var(--progress), rgba(255, 255, 255, .2) 0);
  }

  [list] {
    position-area: block-start span-inline-start;
  }

  cit-activity-row {
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr) auto;
    gap: var(--gap-mid);
    align-items: center;
    min-height: 38px;
    padding: 3px 0;

    & + & {
      border-top: var(--edge-light);
    }

    img {
      width: 30px;
      height: 30px;
      object-fit: contain;

      &[src=''] {
        visibility: hidden;
      }
    }

    [info] > div {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    small {
      margin-left: 4px;
      font-size: inherit;
      color: var(--color-quiet);
    }

    [state] {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-right: 4px;
      color: var(--color-quiet);

      span {
        font-size: var(--icon-size-min);
      }

      &[running] span {
        animation: spin 1.5s linear infinite;
      }
    }

    button {
      width: var(--ui-size-min);
      height: var(--ui-size-min);

      span {
        font-size: var(--icon-size-min);
      }
    }
  }

  [more] {
    padding: var(--gap-mid) 0 0;
    text-align: center;
    color: var(--color-quiet);
  }
}
`;
