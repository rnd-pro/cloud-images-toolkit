import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-paste-edits {
  position: absolute;

  dialog {
    width: 900px;

    &[one] {
      width: 460px;
    }

    > div {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
  }

  [parts] {
    display: flex;
    gap: 24px;
    padding: 8px 20px 0;
    font-size: var(--text-min);

    label {
      display: flex;
      align-items: center;
      gap: var(--gap-mid);
      height: var(--ui-size);
      cursor: pointer;
    }

    &[inert] {
      opacity: .5;
    }
  }

  [scroller] {
    min-height: 0;
  }

  cit-image-grid {
    pointer-events: none;
  }
}
`;
