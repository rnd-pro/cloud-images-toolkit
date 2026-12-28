import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { ImsViewer } from 'immersive-media-spots/wgt/viewer/index.js';
import { getDataUrl } from '../../../iso/getWidgetCode.js';
import { getWidgetUrlTemplate } from '../../getWidgetPage.js';
import { getWidgetType } from '../../widgetTypes.js';

/** Quick changes, such as moving a slider, are shown together */
const UPDATE_DELAY = 150;

/** Width of a map tile in pixels */
const TILE_SIZE = 256;

/**
 * These widgets take new data without a new loading, so the picture does not blink
 * @type {Record<string, (widget: any, index: number) => void>}
 */
const IMAGE_OPENERS = {
  gallery: (widget, index) => widget.goTo(index),
  spinner: (widget, index) => {
    // The frames are loaded by the first play, before it there is only the cover
    if (widget.preview) {
      widget.play();
    }
    widget.pause();
    widget.setAttribute('active', '');
    widget.goToFrame(index);
  },
  diff: (widget, index) => widget.goTo(Math.floor(index / 2)),
};

/** Live preview of the opened widget */
export class WidgetEditor extends Symbiote {

  /** @type {any} */
  #viewer = null;

  /** Type and version of the shown widget */
  #shownKind = '';

  /** @type {number} */
  #updateTimeout;

  init$ = {
    hasPreview: false,
    canAddImages: false,
    title: '',
    text: '',
  };

  #showMessage() {
    let { hasImages } = getWidgetType(this.$['^widget']?.imsType);
    this.$.hasPreview = this.$['^hasWidgetContent'];
    this.$.canAddImages = Boolean(hasImages);
    this.$.title = hasImages ? 'No images yet' : 'No file yet';
    this.$.text = hasImages ? '' : 'Set its URL in Settings';
  }

  /** @param {Error} error */
  #showError(error) {
    this.$.hasPreview = false;
    this.$.canAddImages = false;
    this.$.title = 'The widget is not loaded';
    this.$.text = error.message;
  }

  /** The shown widget, if it has loaded its data */
  get #widget() {
    let widget = this.#viewer?.querySelector(`ims-${this.$['^widget'].imsType}`);
    return widget?.srcData ? widget : null;
  }

  #removeViewer() {
    window.clearTimeout(this.#updateTimeout);
    this.#viewer?.remove();
    this.#viewer = null;
    this.#shownKind = '';
  }

  #openImage() {
    /** @type {WidgetData} */
    let { imsType } = this.$['^widget'];
    let index = this.$['^widgetImages'].at(-1);
    if (index !== undefined && this.#widget) {
      IMAGE_OPENERS[imsType]?.(this.#widget, index);
    }
  }

  #update = () => {
    /** @type {WidgetData} */
    let data = this.$['^widget'];
    if (!this.$['^isWidgetShown'] || !this.$['^hasWidgetContent']) {
      this.#removeViewer();
      return;
    }
    let kind = `${data.imsType} ${data.version}`;
    if (this.#widget && kind === this.#shownKind && Object.hasOwn(IMAGE_OPENERS, data.imsType)) {
      this.#widget.removeAttribute('no-ui');
      this.#widget.srcData = data;
      this.#openImage();
      return;
    }
    if (!this.#viewer) {
      this.#viewer = new ImsViewer();
      this.#viewer.onError = (/** @type {Error} */ error) => this.#showError(error);
      this.append(this.#viewer);
    }
    this.#shownKind = kind;
    this.#viewer.$.urlTpl = getWidgetUrlTemplate(data.version);
    this.#viewer.setAttribute('src-data', getDataUrl(data));
  };

  renderCallback() {
    this.sub('^isWidgetShown', () => {
      this.#removeViewer();
      this.#update();
    });
    ['^widget', '^hasWidgetContent'].forEach((name) => {
      this.sub(name, () => {
        this.#showMessage();
        window.clearTimeout(this.#updateTimeout);
        this.#updateTimeout = window.setTimeout(this.#update, this.#viewer ? UPDATE_DELAY : 0);
      }, false);
    });
    this.sub('^widgetImages', () => {
      if (this.$['^widget']) {
        this.#openImage();
      }
    });
  }

  /**
   * What the opened map shows now
   * @returns {{ center: [number, number], zoom: number } | null} null if the map is not loaded or its IMS version is too old
   */
  getMapView() {
    let map = this.#widget;
    let center = map?.getAnchor?.({
      x: .5,
      y: .5,
    });
    if (!center) {
      return null;
    }
    let [left, right] = [0, 1].map((x) => map.getAnchor({
      x,
      y: .5,
    }));
    // The whole world is one tile at zoom 0, and each next zoom doubles its width
    let worldWidth = map.clientWidth * 360 / (right.lng - left.lng);
    return {
      center: [
        center.lat,
        // The world repeats, after a long way to the side the longitude is out of its range
        Number((center.lng - 360 * Math.round(center.lng / 360)).toFixed(6)),
      ],
      zoom: Math.round(Math.log2(worldWidth / TILE_SIZE)),
    };
  }

  destroyCallback() {
    this.#removeViewer();
  }
}

WidgetEditor.rootStyles = css`
cit-widget-editor {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  min-height: 0;
  background: var(--ground);

  &[hidden] {
    display: none;
  }

  > * {
    grid-area: 1 / 1;
  }

  [empty-state] button {
    background-color: var(--bg-panel);
  }
}
`;

WidgetEditor.template = html`
<div empty-state ${{'@hidden': 'hasPreview'}}>
  <div title>{{title}}</div>
  <div sub>{{text}}</div>
  <button ${{'@hidden': '!canAddImages', onclick: '^onWidgetPickerOpen'}}>Add images</button>
</div>
`;

WidgetEditor.reg('cit-widget-editor');
