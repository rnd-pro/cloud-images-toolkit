import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-replace-dialog {
  position: absolute;

  dialog {
    width: 760px;
  }

  dialog > div {
    padding: 0 16px;
  }

  input {
    appearance: none;
    display: grid;
    place-items: center;
    width: 16px;
    min-width: 0;
    height: 16px;
    margin: 0;
    border: none;
    padding: 0;
    border-radius: 3px;
    background-color: var(--bg-well);
    color: #000;
    cursor: pointer;

    &:checked {
      background-color: var(--color-accent);

      &::before {
        content: 'check';
        font: 600 14px/1 'Material Symbols Outlined';
      }
    }

    &:focus-visible {
      outline: 2px solid var(--color-value);
    }
  }

  cit-replace-row {
    display: block;

    & + & {
      border-top: var(--edge-light);
    }

    label {
      display: grid;
      grid-template-columns: 16px 150px 18px 150px minmax(0, 1fr);
      gap: 16px;
      align-items: center;
      padding: var(--gap-mid) 0;
      cursor: pointer;

      &[skipped] > :not(input) {
        opacity: .4;
      }
    }

    > label > span {
      font-size: var(--icon-size-min);
    }

    cit-preview,
    [picture] {
      height: 112px;
      padding: 0;
      background-color: var(--color-1);
      border-radius: var(--radius-min);
      overflow: hidden;
    }

    [picture] {
      display: grid;
      grid-template: minmax(0, 1fr) / minmax(0, 1fr);
      place-items: center;

      img {
        min-height: 0;
        max-width: 100%;
        max-height: 100%;
        background: var(--ground);
      }
    }

    [info] {
      font-size: var(--text-min);
      line-height: 20px;
      color: var(--color-quiet);

      b {
        margin-left: 4px;
      }

      [name] {
        overflow-wrap: anywhere;
        font-size: var(--text-mid);
        color: var(--color-2);
      }
    }
  }

  footer > div {
    margin-right: auto;
    font-size: var(--text-min);
    line-height: 16px;
    color: var(--color-quiet);
  }
}
`;
