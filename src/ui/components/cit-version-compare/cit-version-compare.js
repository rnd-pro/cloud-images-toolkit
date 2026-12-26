import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { getActualScale } from '../../imageView.js';
import { getVersionList } from '../../getVersionList.js';
import { icon } from '../../icon.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';

/** A larger file is loaded when the zoom does not change any more */
const DETAILS_DELAY = 150;

/** An old version over the opened image, at the left of a divider. The place of the image comes from CSS variables of the viewer */
export class VersionCompare extends Symbiote {

  #versionId = '';
  #src = '';

  /** @type {number} */
  #detailsTimeout;

  init$ = {
    date: '',
    isBroken: false,
  };

  /** @param {number} size */
  #load(size) {
    let versionId = this.#versionId;
    let src = this.$['^getVersionPreview'](versionId, size);
    if (src === this.#src) {
      return;
    }
    this.#src = src;
    let picture = new Image();
    picture.draggable = false;
    picture.onload = () => {
      let [shown] = this.ref.picture.querySelectorAll('img');
      if (versionId === this.#versionId && !(shown?.naturalWidth > picture.naturalWidth)) {
        this.ref.picture.replaceChildren(picture);
      }
    };
    picture.onerror = () => {
      this.$.isBroken = versionId === this.#versionId && !this.ref.picture.children.length;
    };
    picture.src = src;
  }

  #planDetails = () => {
    window.clearTimeout(this.#detailsTimeout);
    if (this.#versionId) {
      this.#detailsTimeout = window.setTimeout(() => {
        let { width } = this.ref.picture.getBoundingClientRect();
        this.#load(Math.max(PREVIEW_SIZE, Math.min(width, Number(this.#image?.width) * getActualScale() || Infinity)));
      }, DETAILS_DELAY);
    }
  };

  /** @returns {CloudImageDescriptor | undefined} */
  get #image() {
    return this.$['^images'][this.$['^openedId']];
  }

  #update = () => {
    let image = this.#image;
    let versionId = image ? this.$['^versionId'] : '';
    if (versionId === this.#versionId) {
      return;
    }
    this.#versionId = versionId;
    this.#src = '';
    this.$.isBroken = false;
    this.ref.picture.replaceChildren();
    this.toggleAttribute('hidden', !versionId);
    this.#moveDivider(.5);
    if (versionId) {
      this.$.date = getVersionList(image).find(({ cdnId }) => cdnId === versionId)?.date;
      this.#load(PREVIEW_SIZE);
      this.#planDetails();
    }
  };

  /** @param {number} position - from 0 to 1 */
  #moveDivider(position) {
    this.parentElement.style.setProperty('--divider', `${Math.max(0, Math.min(1, position)) * 100}cqw`);
  }

  #initDrag() {
    let { divider } = this.ref;
    divider.onpointerdown = (e) => {
      // The viewer moves the image
      e.stopPropagation();
      divider.setPointerCapture(e.pointerId);
    };
    divider.onpointermove = (e) => {
      if (divider.hasPointerCapture(e.pointerId)) {
        e.stopPropagation();
        let { left, width } = this.parentElement.getBoundingClientRect();
        this.#moveDivider((e.clientX - left) / width);
      }
    };
  }

  renderCallback() {
    this.#initDrag();
    this.toggleAttribute('hidden', true);
    this.sub('^versionId', this.#update, false);
    this.sub('^openedId', this.#update, false);
    this.sub('^zoom', this.#planDetails, false);
  }

  destroyCallback() {
    window.clearTimeout(this.#detailsTimeout);
  }
}

VersionCompare.rootStyles = css`
cit-version-compare {
  display: block;
  position: absolute;
  inset: 0;
  pointer-events: none;

  &[hidden] {
    display: none;
  }

  [old] {
    position: absolute;
    top: 0;
    left: 0;
    width: var(--width, 100cqw);
    height: var(--height, 100cqh);
    transform: translate(var(--x, 0px), var(--y, 0px));
    clip-path: inset(0 calc(var(--x, 0px) + var(--width, 100cqw) - var(--divider)) 0 0);
    background: var(--ground);

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  }

  [lost] {
    position: absolute;
    inset: 0 calc(100cqw - var(--divider)) 0 0;
    display: grid;
    place-items: center;
    overflow: hidden;
    color: var(--color-quiet);

    &[hidden] {
      display: none;
    }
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

    &[current] {
      left: auto;
      right: var(--gap-mid);
    }
  }

  [divider] {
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

VersionCompare.template = html`
<div old ref="picture"></div>
<div lost ${{'@hidden': '!isBroken'}}>${icon('broken_image')}</div>
<small>{{date}}</small>
<small current>Current</small>
<div divider ref="divider"></div>
`;

VersionCompare.reg('cit-version-compare');
