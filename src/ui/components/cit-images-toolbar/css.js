import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-images-toolbar {
  display: contents;

  cit-navigator {
    height: 200px;
    background: var(--ground);
    border-radius: var(--radius-min);

    &[openable] {
      cursor: zoom-in;
    }

    img {
      background: none;
    }
  }

  [widgets] {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--gap-min);
  }
}
`;
