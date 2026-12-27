import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-image-viewer {
  [broken] {
    display: grid;
    place-items: center;
    height: 100%;
    color: var(--color-quiet);

    &[hidden] {
      display: none;
    }
  }

  &:has(cit-version-compare:not([hidden])) {
    [picture] {
      clip-path: inset(0 0 0 calc(var(--divider) - var(--x)));
    }

    [broken] {
      margin-left: var(--divider);
    }
  }
}
`;
