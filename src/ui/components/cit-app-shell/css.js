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
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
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

    [loader] {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background-color: rgba(0, 0, 0, .6);
      backdrop-filter: blur(4px);
      box-shadow: 0 0 20px rgba(0, 0, 0, .5);
      border: var(--edge-light);
      border-radius: 12px;
      padding: 30px;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;

      &[hidden] {
        display: none;
      }

      span {
        animation: spin 2s linear infinite;
      }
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

  [itemize-container] {
    display: contents;
  }

  [status] {
    display: flex;
    gap: var(--gap-max);
    padding: 0 var(--gap-min);
    font-size: var(--text-min);
    color: var(--color-text);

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

    [footer] {
      margin-left: auto;
      color: var(--color-quiet);
    }
  }
}
`;
