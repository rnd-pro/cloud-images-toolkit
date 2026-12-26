import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-widget-panel {
  display: none;

  &[active] {
    display: contents;
  }

  [settings] {
    &[hidden] {
      display: none;
    }

    cit-tabs {
      margin-bottom: 0;
      --tab-color: rgb(0, 254, 135);
    }

    [toolbar] {
      border-radius: 0 0 var(--radius-mid) var(--radius-mid);

      &::before {
        display: none;
      }
    }
  }

  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: var(--text-min);
  }

  [data-image] {
    display: flex;
    align-items: flex-end;
    gap: var(--gap-mid);

    img {
      width: 72px;
      height: 72px;
      border-radius: var(--radius-min);
      background-color: var(--color-2);
      image-rendering: pixelated;
    }
  }
}
`;
