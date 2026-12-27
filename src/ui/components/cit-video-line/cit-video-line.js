import Symbiote from '@symbiotejs/symbiote';
import { drawFilm } from '../../drawFilm.js';
import { formatMoment } from '../../videoFacts.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** Seconds between the time marks */
const MARK_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const MARK_WIDTH = 80;

/** The window can be resized for some time */
const RESIZE_DELAY = 200;

/** Frames of the opened video in one line: dragging along them shows any moment */
export class VideoLine extends Symbiote {

  /** @type {AbortController | null} */
  #drawing = null;

  /** @type {number} */
  #resizeTimeout;

  /** @type {ResizeObserver} */
  #resizeObserver;

  /** What the film shows, to draw it only once */
  #filmKey = '';

  init$ = {
    isHidden: true,
    playIcon: '',
    soundIcon: '',
    time: '',
    length: '',
    /** @type {{ text: string, left: string }[]} */
    marks: [],
    /** @type {{ start: number, text: string, left: string, width: string }[]} */
    subtitleMarks: [],
    hasSubtitleMarks: false,
    hasFlag: false,
    flagTitle: '',

    onStep: (e) => {
      this.$['^onVideoStep'](Number(e.currentTarget.getAttribute('step')), e.shiftKey);
    },

    onLineDown: (e) => {
      let subtitle = e.target.closest('cit-subtitle-mark');
      if (subtitle) {
        this.$['^onSubtitleSeek'](subtitle.$.start);
      } else if (!e.target.closest('button')) {
        this.ref.line.setPointerCapture(e.pointerId);
        this.#goTo(e);
      }
    },

    onLineMove: (e) => {
      if (this.ref.line.hasPointerCapture(e.pointerId)) {
        this.#goTo(e);
      }
    },

    onFlagClick: () => {
      this.$['^onVideoSeek'](this.#coverTime);
    },
  };

  get #length() {
    return this.$['^videoFile']?.length || 0;
  }

  /** @returns {number | undefined} */
  get #coverTime() {
    return this.$['^images'][this.$['^openedId']]?.cover?.time;
  }

  /** @param {PointerEvent} e */
  #goTo({ clientX }) {
    let { left, width } = this.ref.line.getBoundingClientRect();
    this.$['^onVideoSeek']((clientX - left) / width * this.#length);
  }

  /**
   * @param {string} name
   * @param {number} time
   */
  #setPlace(name, time) {
    this.ref.line.style.setProperty(name, String(Math.min(1, time / this.#length || 0)));
  }

  #updateTime = () => {
    let time = this.$['^videoTime'];
    this.$.time = formatMoment(time, 2);
    this.#setPlace('--position', time);
  };

  #updateFlag = () => {
    let time = this.#coverTime;
    this.$.hasFlag = time !== undefined && time < this.#length;
    if (this.$.hasFlag) {
      this.$.flagTitle = `Cover, ${formatMoment(time)}`;
      this.#setPlace('--flag', time);
    }
  };

  #updateMarks() {
    let length = this.#length;
    let maxCount = Math.max(1, this.ref.line.clientWidth / MARK_WIDTH);
    let step = MARK_STEPS.find((seconds) => length / seconds <= maxCount) || MARK_STEPS.at(-1);
    // The last one needs a place for its text
    this.$.marks = Array.from({
      length: Math.floor(length / step) + 1,
    }, (_, index) => index * step).filter((time) => !time || (1 - time / length) * maxCount > .5).map((time) => ({
      text: formatMoment(time),
      left: `${time / length * 100 || 0}%`,
    }));
  }

  #updateSubtitleMarks = () => {
    let length = this.#length;
    /** @type {import('../../../iso/parseSubtitles.js').SubtitleCue[]} */
    let cues = this.$['^subtitleCues'].filter(({ start }) => start < length);
    this.$.subtitleMarks = cues.map(({ start, end, text }) => ({
      start,
      text,
      left: `${start / length * 100}%`,
      width: `${(Math.min(end, length) - start) / length * 100}%`,
    }));
    this.$.hasSubtitleMarks = cues.length > 0;
  };

  #updateFilm = () => {
    let { url = '', length = 0 } = this.$['^videoFile'] || {};
    let { film, line } = this.ref;
    let width = Math.round(line.clientWidth * window.devicePixelRatio);
    let key = url && length && width ? `${url} ${length} ${width}` : '';
    if (key === this.#filmKey) {
      return;
    }
    this.#filmKey = key;
    this.#drawing?.abort();
    if (!key) {
      film.width = 0;
      return;
    }
    let old = document.createElement('canvas');
    old.width = film.width;
    old.height = film.height;
    if (film.width) {
      old.getContext('2d').drawImage(film, 0, 0);
    }
    film.width = width;
    film.height = Math.round(film.clientHeight * window.devicePixelRatio);
    if (old.width) {
      film.getContext('2d').drawImage(old, 0, 0, film.width, film.height);
    }
    this.#drawing = new AbortController();
    drawFilm(film, {
      url,
      length,
      signal: this.#drawing.signal,
    });
  };

  renderCallback() {
    ['^videoFile', '^videoNote'].forEach((name) => {
      this.sub(name, () => {
        this.$.isHidden = !this.$['^videoFile'] && !this.$['^videoNote'];
      });
    });

    this.sub('^videoFile', () => {
      this.$.length = formatMoment(this.#length, 2);
      this.#updateTime();
      this.#updateFlag();
      this.#updateMarks();
      this.#updateSubtitleMarks();
      this.#updateFilm();
    });
    this.sub('^subtitleCues', this.#updateSubtitleMarks, false);
    this.sub('^videoTime', this.#updateTime, false);
    this.sub('^images', this.#updateFlag, false);

    this.sub('^isVideoPlaying', (isPlaying) => {
      this.$.playIcon = isPlaying ? 'pause' : 'play_arrow';
    });
    this.sub('^isVideoMuted', (isMuted) => {
      this.$.soundIcon = isMuted ? 'volume_off' : 'volume_up';
    });

    this.#resizeObserver = new ResizeObserver(() => {
      if (this.$['^videoFile']) {
        this.#updateMarks();
        window.clearTimeout(this.#resizeTimeout);
        this.#resizeTimeout = window.setTimeout(this.#updateFilm, RESIZE_DELAY);
      }
    });
    this.#resizeObserver.observe(this.ref.line);
  }

  destroyCallback() {
    this.#drawing?.abort();
    this.#resizeObserver.disconnect();
    window.clearTimeout(this.#resizeTimeout);
  }
}

VideoLine.rootStyles = styles;
VideoLine.template = template;

VideoLine.reg('cit-video-line');
