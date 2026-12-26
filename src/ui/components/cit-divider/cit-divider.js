import Symbiote, { html, css } from '@symbiotejs/symbiote';

/** A line to drag between two pictures that are cut at `--divider` */
export class Divider extends Symbiote {

  init$ = {
    '@before': '',
    '@after': '',
  };

  /**
   * It gets `--divider`
   * @type {HTMLElement}
   */
  area = null;

  reset() {
    this.#move(.5);
  }

  /** @param {number} position - from 0 to 1 */
  #move(position) {
    this.area.style.setProperty('--divider', `${Math.max(0, Math.min(1, position)) * 100}cqw`);
  }

  renderCallback() {
    let { line } = this.ref;
    line.onpointerdown = (e) => {
      // The view under it moves the picture
      e.stopPropagation();
      line.setPointerCapture(e.pointerId);
    };
    line.onpointermove = (e) => {
      if (line.hasPointerCapture(e.pointerId)) {
        e.stopPropagation();
        let { left, width } = this.getBoundingClientRect();
        this.#move((e.clientX - left) / width);
      }
    };
  }
}

Divider.rootStyles = css`
cit-divider {
  display: block;
  position: absolute;
  inset: 0;
  pointer-events: none;

  &[hidden] {
    display: none;
  }

  small {
    position: absolute;
    top: var(--gap-mid);
    left: var(--gap-mid);
    padding: 3px 8px;
    background-color: rgba(0, 0, 0, .7);
    border-radius: var(--radius-min);
    font-size: var(--text-min);
    line-height: 16px;

    &[after] {
      left: auto;
      right: var(--gap-mid);
    }
  }

  [line] {
    position: absolute;
    top: 0;
    bottom: 0;
    left: calc(var(--divider) - 16px);
    display: grid;
    place-items: center;
    width: 32px;
    pointer-events: auto;
    cursor: ew-resize;
    touch-action: none;

    &::before {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      background-color: rgb(255, 255, 255);
      box-shadow: 0 0 4px rgba(0, 0, 0, .5);
    }

    &::after {
      content: '';
      position: relative;
      width: 28px;
      height: 28px;
      background-color: rgb(255, 255, 255);
      border-radius: 50%;
      box-shadow: 0 0 8px rgba(0, 0, 0, .5);
    }
  }
}
`;

Divider.template = html`
<small>{{@before}}</small>
<small after>{{@after}}</small>
<div line ref="line"></div>
`;

Divider.reg('cit-divider');
