import { request } from './request.js';

/** A lot of small files must not flood the dashboards */
const UPDATE_DELAY = 100;

/** @type {ActivityState[]} */
const ACTIVE_STATES = [
  'waiting',
  'running',
];

/** What happens to the files of one collection, for the dashboards */
export class Activity {

  /** @type {Map<CITConfig, Activity>} */
  static #instances = new Map();

  /**
   * @param {CITConfig} cfg
   * @returns {Activity}
   */
  static get(cfg) {
    if (!this.#instances.has(cfg)) {
      this.#instances.set(cfg, new Activity());
    }
    return this.#instances.get(cfg);
  }

  /** @type {Map<string, ActivityTask>} */
  #tasks = new Map();
  /** @type {Set<string>} */
  #changed = new Set();
  /** @type {ActivityUpdate['images']} */
  #images = {};
  #pausedUntil = 0;
  /** @type {ReturnType<typeof setTimeout> | null} */
  #updateTimer = null;

  /** @type {((update: ActivityUpdate) => void) | null} */
  onUpdate = null;

  /** @type {CdnRequest} */
  request = (url, init, allowedStatuses) => request(url, init, allowedStatuses, (pausedUntil) => {
    this.#pausedUntil = pausedUntil;
    this.#planUpdate();
  });

  /** @returns {ActivityTask[]} */
  get tasks() {
    return [...this.#tasks.values()];
  }

  /** @returns {ActivityUpdate} everything that is known now */
  get snapshot() {
    return this.#createUpdate(this.tasks);
  }

  /**
   * @param {string[]} imgPaths
   * @param {ActivityType} type
   * @returns {string[]} the ones with failed work of this type
   */
  getFailed(imgPaths, type) {
    return imgPaths.filter((imgPath) => {
      let task = this.#tasks.get(imgPath);
      return task?.state === 'failed' && task.type === type;
    });
  }

  /**
   * Finished work of the past is removed when new work starts, errors stay
   * @param {string[]} imgPaths
   * @param {ActivityType} type
   */
  add(imgPaths, type) {
    if (!imgPaths.length) {
      return;
    }
    if (type === 'process') {
      // It replaces the finished upload, and the dashboards have to know about that too
      this.#sendUpdate();
    }
    if (!this.tasks.some(({ state }) => ACTIVE_STATES.includes(state))) {
      this.clear('done');
    }
    let time = Date.now();
    imgPaths.forEach((imgPath) => this.#set({
      imgPath,
      type,
      state: 'waiting',
      time,
    }));
  }

  /**
   * @param {string} imgPath
   * @param {ActivityState} state
   * @param {string} [error] - reason of a failure
   */
  update(imgPath, state, error) {
    this.#set({
      type: 'upload',
      time: Date.now(),
      ...this.#tasks.get(imgPath),
      imgPath,
      state,
      error,
      progress: undefined,
    });
  }

  /**
   * @param {string} imgPath
   * @param {number} [progress] - from 0 to 1, if it is known
   */
  setProgress(imgPath, progress) {
    this.#set({
      ...this.#tasks.get(imgPath),
      state: 'running',
      progress,
    });
  }

  /**
   * @param {string} imgPath
   * @param {CloudImageDescriptor | null} [image] - new data of the image, `null` if it is deleted
   */
  finish(imgPath, image) {
    if (image !== undefined) {
      this.#images[imgPath] = image;
    }
    this.update(imgPath, 'done');
  }

  /** @param {string} imgPath */
  remove(imgPath) {
    this.#tasks.delete(imgPath);
    this.#changed.add(imgPath);
    this.#planUpdate();
  }

  /** @param {ActivityState} state */
  clear(state) {
    this.tasks.filter((task) => task.state === state).forEach(({ imgPath }) => this.remove(imgPath));
  }

  /** @param {ActivityTask} task */
  #set(task) {
    this.#tasks.set(task.imgPath, task);
    this.#changed.add(task.imgPath);
    this.#planUpdate();
  }

  #planUpdate() {
    this.#updateTimer ??= this.onUpdate && setTimeout(() => this.#sendUpdate(), UPDATE_DELAY);
  }

  /** Sends the planned update now */
  #sendUpdate() {
    if (!this.#updateTimer) {
      return;
    }
    clearTimeout(this.#updateTimer);
    this.#updateTimer = null;
    let changed = [...this.#changed];
    let update = this.#createUpdate(changed.map((imgPath) => this.#tasks.get(imgPath)).filter(Boolean));
    update.removed = changed.filter((imgPath) => !this.#tasks.has(imgPath));
    update.images = this.#images;
    this.#changed.clear();
    this.#images = {};
    this.onUpdate(update);
  }

  /**
   * @param {ActivityTask[]} tasks
   * @returns {ActivityUpdate}
   */
  #createUpdate(tasks) {
    return {
      tasks,
      removed: [],
      images: {},
      pause: Math.max(this.#pausedUntil - Date.now(), 0),
    };
  }

}

export default Activity;
