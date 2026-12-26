import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-scene-list {
  flex: none;
  display: flex;
  flex-direction: column;
  width: var(--tree-width);
  overflow: auto;
  padding: var(--gap-mid) 6px;
  background-color: var(--bg-shade);
  user-select: none;

  &[hidden] {
    display: none;
  }

  header {
    padding: 0 4px 8px;
    font-size: var(--text-min);
    color: var(--color-quiet);

    b {
      font-weight: 400;
      color: var(--color-value);
    }
  }

  small {
    font-size: var(--text-min);
    color: var(--color-quiet);
  }

  [list] {
    position: relative;
  }

  cit-scene-row {
    display: block;
    padding-bottom: var(--gap-min);
  }

  [row] {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) auto;
    gap: 8px;
    padding: 4px;
    border-radius: var(--radius-min);
    cursor: pointer;

    &:hover {
      background-color: rgba(255, 255, 255, .05);
    }

    &[current] {
      background-color: var(--bg-active);
      box-shadow: inset var(--shadow-selected);
    }

    &[broken] .material-symbols-outlined {
      color: var(--color-warning);
    }
  }

  [picture] {
    display: grid;
    height: 42px;
    background-color: var(--bg-well);
    border-radius: var(--radius-min);
    overflow: hidden;

    > * {
      grid-area: 1 / 1;
    }

    .material-symbols-outlined {
      place-self: center;
      font-size: var(--icon-size);
      color: var(--color-quiet);
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  [text] {
    display: grid;
    align-content: center;
    gap: var(--gap-min);

    > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  > button {
    flex: none;
    margin-top: 6px;
    background-color: var(--bg-panel);
  }

  [mark] {
    position: absolute;
    left: 0;
    right: 0;
    height: 2px;
    margin-top: -2px;
    background-color: var(--color-accent);
    pointer-events: none;

    &[hidden] {
      display: none;
    }
  }
}
`;
