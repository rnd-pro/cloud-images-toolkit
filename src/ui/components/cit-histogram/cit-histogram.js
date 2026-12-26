import Symbiote, { html, css } from '@symbiotejs/symbiote';

const HEIGHT = 100;

/** Higher levels are cut, otherwise a plain background hides all other tones */
const CUT_SHARE = .97;

/** How many pixels are dark, at the left, and light, at the right */
export class Histogram extends Symbiote {

  init$ = {
    /** @type {number[]} */
    levels: [],
  };

  renderCallback() {
    this.sub('levels', (/** @type {number[]} */ levels) => {
      let limit = levels.toSorted((a, b) => a - b)[Math.floor(levels.length * CUT_SHARE)] || Math.max(...levels, 1);
      let points = levels.map((count, index) => `L${index} ${HEIGHT - Math.min(1, count / limit) * HEIGHT}`);
      this.ref.shape.setAttribute('d', `M0 ${HEIGHT}${points.join('')}V${HEIGHT}Z`);
    });
  }
}

Histogram.rootStyles = css`
cit-histogram {
  display: block;
  height: 64px;
  padding-top: 4px;
  background-color: var(--color-1);
  border-radius: var(--radius-min);
  overflow: hidden;

  svg {
    display: block;
    width: 100%;
    height: 100%;
  }

  path {
    fill: rgba(255, 255, 255, .35);
  }
}
`;

Histogram.template = html`
<svg viewBox="0 0 255 ${HEIGHT}" preserveAspectRatio="none"><path ref="shape"></path></svg>
`;

Histogram.reg('cit-histogram');
