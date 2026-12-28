import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-setting-list {
  display: block;
  font-size: var(--text-min);

  &[hidden] {
    display: none;
  }

  > div {
    display: grid;
    gap: 4px;
  }

  label {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 130px) 44px;
    align-items: center;
    gap: var(--gap-mid);
    min-height: var(--ui-size);
    line-height: 16px;

    &[control='switch'],
    &[control='select'],
    &[control='number'] {
      grid-template-columns: minmax(0, 1fr) auto;
    }

    &[control='text'],
    &[control='lines'],
    &[control='swatches'],
    &[wide] {
      grid-template-columns: minmax(0, 1fr);
      gap: 4px;
      padding: 3px 0;
    }

    &[control='range'][wide] {
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0;

      cit-setting-control {
        grid-area: 2 / 1 / auto / -1;
      }
    }

    &[control='color'] {
      grid-template-columns: minmax(0, 1fr) 40px auto;
      grid-auto-flow: column;
    }

    &:not([control='range'], [control='color']) output {
      display: none;
    }
  }

  output {
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    color: var(--color-value);
  }

  textarea {
    white-space: pre;
    overflow-x: auto;
  }

  input[type='number'] {
    width: 130px;
  }

  select {
    min-width: 130px;
  }

  input[type='color'] {
    padding: 2px;
    cursor: pointer;
  }

  button[round] {
    background: none;

    &[hidden] {
      display: none;
    }

    span {
      font-size: 14px;
    }
  }
}
`;
