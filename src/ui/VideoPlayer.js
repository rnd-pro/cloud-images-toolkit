import { measureFrame } from './measureFrame.js';
import { closeVideo, showMoment } from './showMoment.js';

const USUAL_FRAME = 1 / 30;

/** Exactly at the start of a frame browsers can show the previous one */
const INSIDE_FRAME = .001;

/** While a key is held, the video must not go on for long after its release */
const MAX_STEPS = 2;

/** One local video: playing, any moment of it and single frames */
export class VideoPlayer {

  /** @type {HTMLVideoElement} */
  #video;

  /** @type {(time: number) => void} */
  #onTime;

  /** @type {Promise<Event>} */
  #loading;

  #frameLength = USUAL_FRAME;

  /**
   * Start of the visible frame. Firefox does not tell it after a seek
   * @type {number | null}
   */
  #frameStart = 0;

  /** @type {number | null} */
  #target = null;

  /** @type {Promise<void> | null} */
  #seeking = null;

  #steps = 0;
  #isStepping = false;

  /** The end of the file, some recorded files do not have it */
  length = 0;

  /**
   * @param {HTMLVideoElement} video
   * @param {(time: number) => void} onTime
   */
  constructor(video, onTime) {
    this.#video = video;
    this.#onTime = onTime;
    this.#loading = new Promise((resolve) => {
      video.addEventListener('loadedmetadata', resolve, {
        once: true,
      });
    });
    if (video.requestVideoFrameCallback) {
      video.requestVideoFrameCallback(this.#onFrame);
    } else {
      this.#frameStart = null;
      video.addEventListener('timeupdate', () => onTime(video.currentTime));
    }
    measureFrame(video.src).then((length) => {
      this.#frameLength = length || USUAL_FRAME;
    });
  }

  /** @type {VideoFrameRequestCallback} */
  #onFrame = (now, { mediaTime }) => {
    let { paused, currentTime } = this.#video;
    let isExact = !paused || Math.abs(mediaTime - currentTime) > INSIDE_FRAME / 2;
    this.#frameStart = isExact ? mediaTime : null;
    if (this.#target === null) {
      this.#onTime(mediaTime);
    }
    this.#video.requestVideoFrameCallback(this.#onFrame);
  };

  /** Seconds, the start of the visible frame if it is known */
  get time() {
    return this.#frameStart ?? this.#video.currentTime;
  }

  toggle() {
    if (this.#video.paused) {
      // The video can be closed before its start
      this.#video.play().catch(() => {});
    } else {
      this.#video.pause();
    }
  }

  /**
   * Dragging asks for new moments faster than they can be shown, so only the last one is kept
   * @param {number} time
   * @returns {Promise<void>}
   */
  seek(time) {
    this.#target = Math.max(0, Math.min(this.length - INSIDE_FRAME, time)) + INSIDE_FRAME;
    this.#onTime(this.#target);
    this.#seeking ??= this.#showTargets();
    return this.#seeking;
  }

  /**
   * Shows the first frame that starts at this time or later
   * @param {number} time
   */
  seekFrame(time) {
    this.seek(time + this.#frameLength - 2 * INSIDE_FRAME);
  }

  async #showTargets() {
    await this.#loading;
    while (this.#target !== null) {
      let target = this.#target;
      this.#target = null;
      await showMoment(this.#video, target);
    }
    this.#seeking = null;
  }

  /** @param {number} seconds */
  skip(seconds) {
    this.seek((this.#target ?? this.#video.currentTime) + seconds);
  }

  /** @param {number} direction - 1 for the next frame, -1 for the previous one */
  async step(direction) {
    this.#video.pause();
    this.#steps = Math.max(-MAX_STEPS, Math.min(MAX_STEPS, this.#steps + direction));
    if (this.#isStepping) {
      return;
    }
    this.#isStepping = true;
    await this.#seeking;
    while (this.#steps) {
      let step = Math.sign(this.#steps);
      this.#steps -= step;
      // The middle of the next frame. Without its start the same place of it
      let time = this.#frameStart === null
        ? this.#video.currentTime + step * this.#frameLength
        : this.#frameStart + (step + .5) * this.#frameLength;
      if (time < this.length && time > -this.#frameLength) {
        await this.seek(time - INSIDE_FRAME);
      }
    }
    this.#isStepping = false;
  }

  /**
   * @param {string} type
   * @returns {Promise<Blob>} the visible frame in the full size
   */
  getPicture(type) {
    let { videoWidth, videoHeight } = this.#video;
    let canvas = document.createElement('canvas');
    canvas.width = videoWidth;
    canvas.height = videoHeight;
    canvas.getContext('2d').drawImage(this.#video, 0, 0);
    return new Promise((resolve) => canvas.toBlob(resolve, type, .92));
  }

  close() {
    closeVideo(this.#video);
  }
}

export default VideoPlayer;
