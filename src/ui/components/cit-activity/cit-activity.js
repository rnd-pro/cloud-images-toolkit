import Symbiote from '@symbiotejs/symbiote';
import { isVideoId } from '../../../iso/collectionId.js';
import { collectionIds } from '../../../node/CFG.js';
import { getFileQuestion } from '../../deleteQuestions.js';
import { getActivitySummary, getTaskText } from '../../getActivitySummary.js';
import { getLibraryConfig } from '../../library.js';
import { getLocalUrl } from '../../getLocalUrl.js';
import { WsClient } from '../../WsClient.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const MAX_ROWS = 200;
const THUMB_SIZE = 30;

/** @type {Partial<Record<ActivityState, string>>} */
const STATE_ICONS = {
  waiting: 'schedule',
  running: 'progress_activity',
  done: 'check',
};

/** @typedef {ActivityTask & { collectionIndex: CollectionId }} CollectionTask */

/** Progress in the status line and the list of files above it. It has all collections, so the work is visible after a change of the collection */
export class CitActivity extends Symbiote {

  /** @type {CollectionTask[]} */
  #tasks = [];

  /** @type {number} */
  #pauseTimeout;

  init$ = {
    text: '',
    count: '',
    isActive: false,
    errorText: '',
    clearText: '',
    moreText: '',
    rows: [],

    onToggle: (/** @type {ToggleEvent} */ e) => {
      this.toggleAttribute('opened', e.newState === 'open');
      this.#updateRows();
    },

    onRowRetry: (e) => {
      this.#retry([
        this.#getRowTask(e),
      ]);
    },

    onRowDelete: async (e) => {
      let { collectionIndex, imgPath, time } = this.#getRowTask(e);
      let isActive = collectionIndex === this.$['^libraryId'];
      let isAgreed = await this.$['^ask'](getFileQuestion({
        imgPath,
        picture: isVideoId(collectionIndex) ? '' : new URL(getLocalUrl(collectionIndex, imgPath, {
          time,
        }), window.location.href).href,
        isOnCdn: isActive && Object.hasOwn(this.$['^images'], imgPath),
      }));
      if (isAgreed) {
        this.#send('DISCARD', {
          collectionIndex,
          selection: [
            imgPath,
          ],
        });
      }
    },

    onRetry: () => {
      this.#retry(this.#tasks.filter(({ state }) => state === 'failed'));
    },

    onClear: () => {
      let state = this.#tasks.some((task) => task.state === 'done') ? 'done' : 'failed';
      collectionIds.forEach((collectionIndex) => this.#send('CLEAR_ACTIVITY', {
        collectionIndex,
        state,
      }));
    },
  };

  /** @param {CollectionTask} task */
  #getId({ collectionIndex, imgPath }) {
    return `${collectionIndex}:${imgPath}`;
  }

  /** @param {Event} e */
  #getRowTask({ target }) {
    let { id } = /** @type {any} */ (target).closest('cit-activity-row').$;
    return this.#tasks.find((task) => this.#getId(task) === id);
  }

  /**
   * @param {WsCmdType} cmd
   * @param {any} data
   */
  #send(cmd, data) {
    WsClient.send({
      cmd,
      data,
    }).catch(() => {
      this.$['^message'] = '🔴 No connection to the CIT server.';
    });
  }

  /** @param {CollectionTask[]} tasks */
  #retry(tasks) {
    Map.groupBy(tasks, ({ collectionIndex }) => collectionIndex).forEach((items, collectionIndex) => {
      this.#send('RETRY', {
        collectionIndex,
        selection: items.map(({ imgPath }) => imgPath),
      });
    });
  }

  /** @param {CollectionTask} task */
  #getThumb({ collectionIndex, imgPath, type, time }) {
    if (collectionIndex === this.$['^libraryId']) {
      return this.$['^getPreview'](imgPath, THUMB_SIZE);
    }
    return type === 'upload' && !isVideoId(collectionIndex) ? getLocalUrl(collectionIndex, imgPath, {
      time,
    }) : '';
  }

  /** @param {CollectionTask} task */
  #getRow(task) {
    let { collectionIndex, imgPath, type, state, error = '' } = task;
    let isFailed = state === 'failed';
    return {
      id: this.#getId(task),
      name: imgPath.split('/').pop(),
      path: imgPath,
      place: collectionIndex === this.$['^libraryId'] ? '' : getLibraryConfig(collectionIndex).name,
      thumb: this.#getThumb(task),
      error,
      stateText: isFailed ? '' : getTaskText(task),
      stateIcon: STATE_ICONS[state] || '',
      isRunning: state === 'running',
      isFailed,
      canDelete: isFailed && type === 'upload',
    };
  }

  #updateRows() {
    let { sortedTasks } = getActivitySummary(this.#tasks);
    let isOpened = this.hasAttribute('opened');
    this.$.rows = isOpened ? sortedTasks.slice(0, MAX_ROWS).map((task) => this.#getRow(/** @type {CollectionTask} */ (task))) : [];
    this.$.moreText = sortedTasks.length > MAX_ROWS ? `And ${sortedTasks.length - MAX_ROWS} more` : '';
  }

  #update = () => {
    /** @type {Map<CollectionId, import('../cit-app-shell/activityState.js').CollectionActivity>} */
    let activitiesById = this.$['^activities'];
    let activities = [...activitiesById.values()];
    this.#tasks = [...activitiesById].flatMap(([collectionIndex, { tasks }]) => [...tasks.values()].map((task) => ({
      ...task,
      collectionIndex,
    })));
    let { errorText, hasDone } = getActivitySummary(this.#tasks);
    // Work that is finished in the other collections is not a part of the progress
    let running = activities.map(({ tasks }) => [...tasks.values()]).filter((tasks) => getActivitySummary(tasks).isActive).flat();
    let { text, count, isActive, progress } = getActivitySummary(running.length ? running : this.#tasks);
    let pause = Math.max(...activities.map(({ pausedUntil }) => pausedUntil)) - Date.now();
    let isPaused = isActive && pause > 0;

    this.$.text = isPaused ? `The CDN asks to wait ${Math.ceil(pause / 1000)} s,` : text;
    this.$.count = count;
    this.$.isActive = isActive;
    this.$.errorText = errorText;
    this.$.clearText = hasDone ? 'Clear finished' : errorText ? 'Clear errors' : '';
    this.ref.bar.style.setProperty('--progress', `${progress * 100}%`);
    this.toggleAttribute('hidden', !this.#tasks.length);
    if (!this.#tasks.length) {
      this.ref.list.hidePopover();
    }
    this.#updateRows();

    window.clearTimeout(this.#pauseTimeout);
    if (isPaused) {
      this.#pauseTimeout = window.setTimeout(this.#update, 1000);
    }
  };

  open() {
    this.ref.list.togglePopover(true);
  }

  renderCallback() {
    this.ref.button.commandForElement = this.ref.list;
    this.sub('^activities', this.#update);
    this.sub('^libraryId', () => this.#updateRows(), false);
  }

  destroyCallback() {
    window.clearTimeout(this.#pauseTimeout);
  }
}

CitActivity.rootStyles = styles;
CitActivity.template = template;

CitActivity.reg('cit-activity');
