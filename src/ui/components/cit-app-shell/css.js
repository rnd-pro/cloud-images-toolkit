import { css } from '@symbiotejs/symbiote';

export const CIT_UI_CSS = css`
* {
  box-sizing: border-box;
}

a {
  color: currentColor;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

cit-ui {
  * {
    scrollbar-width: none;
  }

  display: grid;
  grid-template-columns: min-content minmax(0, 1fr) var(--details-width);
  gap: var(--gap-mid);
  background-color: var(--color-1);
  color: var(--color-2);
  border-radius: var(--radius-max);
  padding: var(--gap-mid);
  font-family: sans-serif;
  font-size: var(--text-mid);
  height: calc(100vh - 16px);

  --ground: var(--ground-dark);

  &[ground='grey'] {
    --ground: var(--ground-grey);
  }

  &[ground='checker'] {
    --ground: var(--ground-checker);
  }

  &[ground='light'] {
    --ground: var(--ground-light);
  }

  [panel] {
    display: flex;
    height: 100%;
    overflow: auto;
    gap: var(--gap-mid);

    &[column] {
      flex-direction: column;
      gap: var(--gap-min);
    }
  }

  [work] {
    display: grid;
    grid-template-rows: minmax(0, 1fr);
    grid-auto-rows: min-content;
    gap: var(--gap-mid);
    min-width: 0;
    min-height: 0;
  }

  [strip] {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-min);
    padding: var(--gap-min) var(--gap-mid) var(--gap-mid);
    background-color: var(--bg-panel);
    border-top: var(--edge-light);
    border-bottom: var(--edge-dark);
    border-radius: var(--radius-mid);
    color: var(--color-quiet);
    font-size: var(--text-min);

    &[hidden] {
      display: none;
    }

    [player] {
      display: flex;
      align-items: center;

      &[hidden] {
        display: none;
      }

      button {
        background: none;

        span {
          font-size: var(--icon-size-min);
        }
      }

      > span {
        margin-left: var(--gap-mid);
        font-variant-numeric: tabular-nums;
      }

      b {
        font-weight: 400;
        color: var(--color-value);
      }
    }
  }

  [viewport] {
    display: grid;
    grid-template-rows: min-content minmax(0, 1fr);
    min-height: 0;
    overflow: hidden;
    background-color: var(--bg-view);
    border-top: 2px solid rgba(0, 0, 0, .7);
    border-bottom: var(--edge-light);
    box-shadow: var(--shadow-view);
    border-radius: var(--radius-mid);

    cit-tabs {
      container-type: inline-size;
      margin-bottom: 0;

      @container (width < 800px) {
        [tab]:not([current]) {
          font-size: 0;

          span {
            margin-right: 0;
            transform: none;
          }
        }
      }
    }

    [main-controls] {
      display: flex;
      gap: var(--gap-min);
      margin-left: auto;
    }

    [view] {
      display: flex;
      min-height: 0;
    }

    [content] {
      position: relative;
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
  }

  [scroller] {
    display: grid;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, .25) transparent;

    &[hidden] {
      display: none;
    }
  }

  [empty-state] {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: rgba(255, 255, 255, .6);
    gap: 16px;

    &[hidden] {
      display: none;
    }

    [title] {
      font-size: 24px;
      font-weight: 300;
    }

    [sub] {
      font-size: 14px;
      opacity: .7;
    }
  }

  [tiles] {
    display: flex;
    justify-content: center;
    align-content: flex-start;
    flex-wrap: wrap;
    gap: var(--gap-mid);
    padding: var(--gap-mid);
  }

  [status] {
    anchor-name: --status;
    contain: inline-size;
    display: flex;
    align-items: center;
    gap: var(--gap-max);
    padding: 0 var(--gap-min);
    font-size: var(--text-min);
    color: var(--color-text);
    white-space: nowrap;

    [selected-size] {
      display: flex;
      align-items: center;
      gap: 4px;

      &[hidden] {
        display: none;
      }

      button {
        width: 16px;
        height: 16px;
        background: none;

        &[hidden] {
          display: none;
        }

        span {
          font-size: 14px;
        }
      }
    }

    cit-activity,
    cit-activity[hidden] + [footer] {
      margin-left: auto;
    }

    [footer] {
      color: var(--color-quiet);
    }

    [error] {
      color: var(--color-warning);
    }

    button[line] {
      gap: var(--gap-mid);
      max-width: 100%;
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

    [opened] button[line] > span[right-icon] {
      transform: none;
    }

    [list] {
      position-anchor: --status;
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
  }
}
`;
