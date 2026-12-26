import { css } from '@symbiotejs/symbiote';

export const DATA_EDITOR_CSS = css`
cit-data-editor {
  display: grid;
  gap: var(--gap-mid);
  width: 100%;

  [fields] {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr) min-content;
    gap: var(--gap-min);
  }

  cit-data-field {
    display: contents;

    > * {
      background-color: rgba(255, 255, 255, .1);
      border-radius: 4px;
      padding: 6px;
    }

    > [key] {
      text-align: right;
    }

    > button[round] {
      height: 100%;
      width: auto;
      border-radius: 4px;
    }
  }

  cit-data-editor {
    padding: var(--gap-mid);
  }

  [new-field] {
    display: flex;
    gap: var(--gap-min);
    justify-self: start;
  }

  input[type="checkbox"] {
    height: var(--ui-size);
    width: var(--ui-size);
    margin: 0;
  }
}
`;
