import { css } from '@symbiotejs/symbiote';

export const styles = css`
cit-story-panel {
  display: none;

  &[active] {
    display: contents;
  }
}
`;
