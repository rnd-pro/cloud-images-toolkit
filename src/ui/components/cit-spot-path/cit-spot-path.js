import Symbiote, { html, css } from '@symbiotejs/symbiote';

/** The way of a hotspot over the picture, with its positions */
export class SpotPath extends Symbiote {

  init$ = {
    /** @type {{ x: number, y: number }[][]} */
    lines: [],
    /** @type {{ x: number, y: number }[]} */
    points: [],
    pointItems: [],
  };

  renderCallback() {
    this.sub('lines', (/** @type {{ x: number, y: number }[][]} */ lines) => {
      this.ref.lines.setAttribute('d', lines.map((line) => `M${line.map(({ x, y }) => `${x} ${y}`).join('L')}`).join(''));
    });
    this.sub('points', (/** @type {{ x: number, y: number }[]} */ points) => {
      this.$.pointItems = points.map(({ x, y }) => ({
        left: `${x * 100}%`,
        top: `${y * 100}%`,
      }));
    });
  }
}

SpotPath.rootStyles = css`
cit-spot-path {
  position: absolute;
  pointer-events: none;

  &[hidden] {
    display: none;
  }

  svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  path {
    fill: none;
    stroke: var(--color-value);
    stroke-width: 2px;
    stroke-dasharray: 5 4;
    vector-effect: non-scaling-stroke;
  }

  b {
    position: absolute;
    width: 9px;
    height: 9px;
    margin: -4.5px;
    background-color: #fff;
    box-shadow: 0 0 2px rgba(0, 0, 0, .8);
    rotate: 45deg;
  }
}
`;

SpotPath.template = html`
<svg viewBox="0 0 1 1" preserveAspectRatio="none"><path ref="lines"></path></svg>
<div itemize="pointItems">
  <template><b ${{'style.left': 'left', 'style.top': 'top'}}></b></template>
</div>
`;

SpotPath.reg('cit-spot-path');
