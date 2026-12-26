import Symbiote, { html } from '@symbiotejs/symbiote';
import { getScene } from '../../../iso/editStory.js';
import { getShareValue, getValueShare } from '../../../iso/spotAxis.js';
import { getWidgetImages } from '../../widgetImages.js';
import { getFilm } from '../cit-film/cit-film.js';
import './cit-spot-row.js';
import { styles } from './css.js';

/** @typedef {import('./cit-spot-row.js').SpotRowData} SpotRowData */

/** @type {(seconds: number) => string} */
let formatSeconds = (seconds) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;

/** @type {Record<SpotAxis['stateKey'], (value: number, max: number) => [string, string, string]>} */
const LABELS = {
  frame: (value, max) => ['Image', String(value + 1), `of ${max + 1}`],
  image: (value, max) => ['Image', String(value + 1), `of ${max + 1}`],
  share: (value) => ['Slider', `${value}%`, ''],
  time: (value, max) => ['Time', formatSeconds(value), `of ${formatSeconds(max)}`],
};

/** More frames than a line can have */
const PAIR_LENGTH = 200;

/** States of the opened widget, and what its hotspots do in them */
export class SpotTimeline extends Symbiote {

  /** @type {ResizeObserver} */
  #resizeObserver;

  init$ = {
    isHidden: true,
    labelName: '',
    current: '',
    total: '',
    /** @type {import('../cit-film/cit-film.js').FilmFrame[]} */
    frames: [],
    isFilm: false,
    /** @type {{ row: SpotRowData }[]} */
    rows: [],

    onFilmDown: (/** @type {PointerEvent} */ e) => {
      this.ref.film.setPointerCapture(e.pointerId);
      this.#seek(e);
    },

    onFilmMove: (/** @type {PointerEvent} */ e) => {
      if (this.ref.film.hasPointerCapture(e.pointerId)) {
        this.#seek(e);
      }
    },
  };

  /** @returns {SpotAxis | null} */
  get #axis() {
    return this.$['^sceneAxis'];
  }

  /** @returns {StoryScene | undefined} */
  get #scene() {
    let story = this.$['^story'];
    return story && getScene(story, this.$['^sceneId']);
  }

  /** @param {PointerEvent} e */
  #seek({ clientX }) {
    let { left, width } = this.ref.film.getBoundingClientRect();
    let value = getShareValue((clientX - left) / width, this.#axis);
    if (value !== this.$['^sceneValue']) {
      this.$['^onSceneSeek'](value);
    }
  }

  #updateFilm = () => {
    let data = this.$['^widgets'][this.#scene?.widget]?.data;
    if (this.$.isHidden || !data) {
      return;
    }
    let { hasImages, stateKey } = this.#axis;
    let images = getWidgetImages(data, this.$['^pathsById']);
    if (stateKey === 'share') {
      // The slider at the start shows only the second picture
      images = images.slice(0, 2).reverse().flatMap((image) => Array(PAIR_LENGTH).fill(image));
    }
    let { clientWidth } = this.ref.line;
    let { frames, isFilm, width } = getFilm(images, clientWidth);
    this.ref.timeline.style.setProperty('--track-width', `${hasImages ? Math.min(width, clientWidth) : clientWidth}px`);
    this.$.isFilm = isFilm;
    this.$.frames = frames;
  };

  #update = () => {
    let axis = this.#axis;
    let isHidden = !this.$['^isStoryShown'] || this.$['^isTestRun'] || !this.#scene || !axis || !Number.isFinite(axis.max) || axis.max < axis.step;
    if (isHidden !== this.$.isHidden) {
      this.$.isHidden = isHidden;
      this.#updateFilm();
    }
    if (isHidden) {
      return;
    }
    let value = this.$['^sceneValue'];
    [this.$.labelName, this.$.current, this.$.total] = LABELS[axis.stateKey](value, axis.max);
    this.ref.timeline.style.setProperty('--playhead', String(getValueShare(value, axis)));
    this.$.rows = this.#scene.spots.map((spot) => ({
      row: {
        spot,
        axis,
        value,
        isSelected: spot.id === this.$['^spotId'],
        positionValue: this.$['^positionValue'],
      },
    }));
  };

  renderCallback() {
    ['story', 'sceneId', 'spotId', 'sceneValue', 'positionValue', 'isStoryShown', 'isTestRun'].forEach((name) => {
      this.sub(`^${name}`, this.#update, false);
    });
    this.sub('^spotId', (/** @type {string} */ spotId) => {
      let index = this.$.isHidden ? -1 : this.#scene.spots.findIndex(({ id }) => id === spotId);
      this.ref.rows.children[index]?.scrollIntoView({
        block: 'nearest',
      });
    }, false);
    this.sub('^sceneAxis', () => {
      this.#update();
      this.#updateFilm();
    }, false);
    this.sub('^widgets', this.#updateFilm, false);
    this.#resizeObserver = new ResizeObserver(this.#updateFilm);
    this.#resizeObserver.observe(this.ref.line);
  }

  destroyCallback() {
    this.#resizeObserver.disconnect();
  }
}

SpotTimeline.rootStyles = styles;

SpotTimeline.template = html`
<div strip ref="timeline" ${{'@hidden': 'isHidden'}}>
  <div head>
    <div label>{{labelName}} <b>{{current}}</b> {{total}}</div>
    <div ref="line">
      <cit-film ref="film" ${{'$.frames': 'frames', '$.isFilm': 'isFilm', onpointerdown: 'onFilmDown', onpointermove: 'onFilmMove'}}></cit-film>
    </div>
  </div>
  <div rows ref="rows" itemize="rows" item-tag="cit-spot-row"></div>
  <div playhead></div>
</div>
`;

SpotTimeline.reg('cit-spot-timeline');
