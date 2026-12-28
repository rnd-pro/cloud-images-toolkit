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
    gap: var(--gap-mid);
  }

  label {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 130px) 44px;
    align-items: center;
    gap: var(--gap-mid);
    min-height: var(--icon-size-min);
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
    }

    &[control='range'][wide] {
      grid-template-columns: minmax(0, 1fr) auto;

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

  input:not([type='range'], [switch]),
  textarea,
  select {
    height: var(--ui-size-min);
    min-height: var(--ui-size-min);
    padding: 0 8px;
  }

  select {
    padding-right: 26px;
  }

  textarea {
    height: auto;
    padding: 5px 8px;
    white-space: pre;
    overflow-x: auto;
  }

  input[type='number'] {
    width: 130px;
  }

  input[type='color'] {
    padding: 2px;
    cursor: pointer;
  }

  button[round] {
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
`;
