import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-images-toolbar {
  display: contents;

  [large] {
    height: 200px;
    background: var(--ground);
    border-radius: var(--radius-min);
    overflow: hidden;

    &[one] {
      cursor: zoom-in;
    }

    img {
      background: none;
    }
  }

  [thumbs] {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--gap-min);

    &[hidden] {
      display: none;
    }

    cit-preview {
      height: 48px;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }
  }

  [widgets] {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--gap-min);
  }
}
`;
