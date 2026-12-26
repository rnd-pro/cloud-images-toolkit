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

  [error] {
    color: var(--color-warning);
  }

  button[line] {
    gap: var(--gap-mid);
    height: 100%;
    padding: 0;
    background: none;
    color: inherit;

    &:hover {
      background: none;
      color: var(--color-2);
    }

    &:active {
      transform: none;
    }

    > span[right-icon] {
      margin: 0;
      transform: rotate(180deg);
    }
  }

  &[opened] button[line] > span[right-icon] {
    transform: none;
  }

  [bar] {
    width: 140px;
    height: 3px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--color-accent) var(--progress), rgba(255, 255, 255, .2) 0);
  }

  [list] {
    position-anchor: --status;
    position-area: block-start span-inline-start;
    inset: auto;
    width: 400px;
    max-width: 100vw;
    margin: 0 0 var(--gap-mid);
    border: none;
    padding: var(--gap-mid);
    background-color: var(--color-1);
    color: var(--color-2);
    font-size: var(--text-min);
    line-height: 16px;
    border-radius: var(--radius-mid);
    box-shadow: var(--shadow-popup), 0 0 0 1px rgba(255, 255, 255, .1);
  }

  [actions] {
    display: flex;
    align-items: center;
    gap: var(--gap-min);
    margin-bottom: 6px;
    color: var(--color-quiet);

    > div {
      margin-right: auto;
    }

    button {
      height: var(--ui-size-min);
      background-color: var(--bg-panel);
    }
  }

  [rows] {
    max-height: min(360px, 50vh);
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, .25) transparent;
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
