import Symbiote from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { getFilm } from '../cit-film/cit-film.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const FRAME_TIME = 80;
const SLIDE_TIME = 1500;

const MIN_SEQUENCE = 8;

/** All images of the grid: dragging along them turns an object */
export class Timeline extends Symbiote {

  /** @type {number} */
  #playInterval;

  #frameCount = 0;

  /** @type {ResizeObserver} */
  #resizeObserver;

  init$ = {
    isHidden: true,
    /** @type {import('../cit-film/cit-film.js').FilmFrame[]} */
    frames: [],
    isFilm: false,
    current: '',
    total: 0,
    /** @type {import('../cit-film/cit-film.js').FilmFrame[]} */
    currentFrames: [],
    playIcon: 'play_arrow',

    onStep: (e) => {
      this.$['^onImageStep'](Number(e.currentTarget.getAttribute('step')));
    },

    onTrackDown: (e) => {
      this.#stop();
      this.ref.track.setPointerCapture(e.pointerId);
      this.#goTo(e);
    },

    onTrackMove: (e) => {
      if (this.ref.track.hasPointerCapture(e.pointerId)) {
        this.#goTo(e);
      }
    },
  };

  /** @returns {string[]} */
  get #imgPaths() {
    return this.$['^imgPaths'];
  }

  /** @param {PointerEvent} e */
  #goTo({ clientX }) {
    let { left, width } = this.ref.track.getBoundingClientRect();
    let frameWidth = width / this.#frameCount;
    let position = (clientX - left - frameWidth / 2) / (width - frameWidth);
    let lastIndex = this.#imgPaths.length - 1;
    let imgPath = this.#imgPaths[Math.round(Math.max(0, Math.min(1, position)) * lastIndex)];
    if (imgPath !== this.$['^openedId']) {
      this.$['^openedId'] = imgPath;
    }
  }

  /** Frames of one object have numbered names and the same size */
  #isSequence() {
    let images = this.$['^images'];
    if (!this.#imgPaths.every((imgPath) => Object.hasOwn(images, imgPath))) {
      // Results of the AI tools
      return false;
    }
    let kinds = new Set(this.#imgPaths.map((imgPath) => {
      let { width, height } = images[imgPath];
      return `${imgPath.replace(/\d+/g, '')} ${width} ${height}`;
    }));
    return kinds.size === 1 && this.#imgPaths.length >= MIN_SEQUENCE;
  }

  #updateFrames = () => {
    let { length } = this.#imgPaths;
    this.$.isHidden = !this.$['^openedId'] || length < 2 || this.$['^isEditing'] || isVideoId(this.$['^libraryId']);
    if (this.$.isHidden) {
      return;
    }
    let { frames, isFilm, width } = getFilm(this.#imgPaths, this.ref.line.clientWidth);
    this.#frameCount = frames.length;
    this.ref.track.style.maxWidth = `${width}px`;
    this.ref.track.style.setProperty('--frame-width', `${100 / this.#frameCount}%`);
    this.$.isFilm = isFilm;
    this.$.frames = frames;
  };

  #updateCurrent = () => {
    let imgPath = this.$['^openedId'];
    let index = this.#imgPaths.indexOf(imgPath);
    this.$.current = index === -1 ? '' : index + 1;
    this.$.total = this.#imgPaths.length;
    this.$.currentFrames = index === -1 ? [] : [
      {
        content: [imgPath],
        size: PREVIEW_SIZE,
      },
    ];
    this.ref.track.style.setProperty('--position', String(index / (this.#imgPaths.length - 1)));
  };

  #stop = () => {
    this.$['^isPlaying'] = false;
  };

  /**
   * The panel has to work with the image that is seen
   * @param {Event} e
   */
  #onOutsideAction = (e) => {
    if (!this.contains(/** @type {Node} */ (e.target))) {
      this.#stop();
    }
  };

  #play() {
    this.#playInterval = window.setInterval(() => {
      if (this.$['^shownId'] === this.$['^openedId']) {
        this.$['^onImageStep'](1, true);
      }
    }, this.#isSequence() ? FRAME_TIME : SLIDE_TIME);
  }

  renderCallback() {
    this.sub('^imgPaths', () => {
      this.#updateFrames();
      this.#updateCurrent();
    });

    this.sub('^isEditing', this.#updateFrames, false);

    this.sub('^openedId', (openedId) => {
      if (!openedId) {
        this.#stop();
      }
      if (this.$.isHidden || !openedId) {
        this.#updateFrames();
      }
      this.#updateCurrent();
    }, false);

    this.sub('^isPlaying', (isPlaying) => {
      window.clearInterval(this.#playInterval);
      this.$.playIcon = isPlaying ? 'pause' : 'play_arrow';
      let action = isPlaying ? 'addEventListener' : 'removeEventListener';
      ['pointerdown', 'focusin'].forEach((name) => {
        window[action](name, this.#onOutsideAction, true);
      });
      if (isPlaying) {
        this.#play();
      }
    });

    this.#resizeObserver = new ResizeObserver(this.#updateFrames);
    this.#resizeObserver.observe(this.ref.line);
  }

  destroyCallback() {
    this.#stop();
    this.#resizeObserver.disconnect();
  }
}

Timeline.rootStyles = styles;
Timeline.template = template;

Timeline.reg('cit-timeline');
