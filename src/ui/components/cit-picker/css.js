import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-image-picker,
cit-widget-picker {
  position: absolute;

  dialog {
    width: 1120px;
    height: calc(100vh - 80px);

    > div {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background-color: var(--bg-view);
    }
  }

  [scroller] {
    flex: 1;
    min-height: 0;
  }
}
`;
