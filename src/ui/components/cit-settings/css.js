import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-settings {
  position: absolute;

  dialog {
    width: 980px;
    height: 720px;

    > header {
      display: grid;
      grid-template-columns: 1fr auto 1fr;

      > button {
        justify-self: end;
      }
    }

    > div {
      display: grid;
      grid-template-columns: 220px minmax(0, 1fr);
      overflow: hidden;
    }

    > footer > div {
      flex: 1;
      margin-right: var(--gap-mid);
      font-size: var(--text-min);
      line-height: 16px;
      color: var(--color-quiet);
    }
  }

  cit-tabs {
    margin: 0;
    padding: 0;
    border: none;
    background: none;

    [tab] {
      transform: none;
      border: none;
      border-radius: var(--radius-min);

      &[current] {
        border: none;
      }

      &:not([current], :hover) {
        background: none;
        color: var(--color-quiet);
      }
    }
  }

  nav {
    padding: var(--gap-mid);
    overflow: auto;
    background-color: var(--bg-shade);

    button {
      justify-content: flex-start;
      width: 100%;
      height: 28px;
      margin-bottom: var(--gap-min);
      padding: 0 8px;
      overflow: hidden;
      text-overflow: ellipsis;

      &:not([current], :hover) {
        background: none;
        color: var(--color-text);
      }

      &[current]:not(:hover) {
        background-color: var(--bg-active);
      }

      &:not([round]) span {
        margin: 0 0 0 auto;
        transform: none;
        color: var(--color-warning);

        &[hidden] {
          display: none;
        }
      }
    }
  }

  h3 {
    margin: 0;
    padding: 8px 8px 4px;
    font-size: var(--text-min);
    font-weight: 400;
    color: var(--color-quiet);

    div + cit-ui-ctx & {
      margin-top: var(--gap-mid);
    }
  }

  [changed]::after {
    content: '';
    flex: none;
    width: 6px;
    height: 6px;
    margin-left: 8px;
    border-radius: 50%;
    background-color: var(--color-accent);
  }

  nav [changed]:has([hidden])::after {
    margin-left: auto;
  }

  [form] {
    position: relative;
    padding: 0 24px 24px;
    overflow: auto;
    scrollbar-width: thin;
    scrollbar-color: rgba(255, 255, 255, .25) transparent;
  }

  cit-json {
    padding-top: 16px;
  }

  section + section {
    margin-top: 16px;
    border-top: var(--edge-light);
  }

  h2 {
    margin: 0;
    padding: 18px 0 4px;
    font-size: 14px;
    font-weight: 400;
    line-height: 20px;
  }

  cit-config-setting {
    display: block;
    padding: 8px 0;
    scroll-margin-top: 40px;

    label {
      display: grid;
      grid-template-columns: 170px minmax(0, 1fr);
      gap: 20px;
      align-items: center;
      min-height: var(--ui-size);

      > span {
        display: flex;
        align-items: center;
        color: var(--color-text);
      }
    }

    input[type='number'] {
      width: 190px;
    }

    [wrong] > * {
      border-bottom-color: var(--color-warning);
    }

    small {
      display: block;
      margin: 4px 0 0 190px;
      font-size: var(--text-min);
      line-height: 16px;
      overflow-wrap: anywhere;
      color: var(--color-quiet);

      &:empty {
        display: none;
      }
    }
  }

  small[wrong],
  footer > [wrong] {
    color: var(--color-warning);
  }

  @media (width < 800px) {
    dialog > div {
      grid-template-columns: 190px minmax(0, 1fr);
    }

    cit-config-setting {
      label {
        grid-template-columns: minmax(0, 1fr);
        gap: 4px;
      }

      small {
        margin-left: 0;
      }
    }
  }
}
`;
