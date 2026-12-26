import Symbiote from '@symbiotejs/symbiote';
import { getSceneItems } from '../../sceneItems.js';
import '../cit-scene-picture/cit-scene-picture.js';
import { styles } from './css.js';
import { template } from './tpl.js';

const PICTURE_SIZE = 60;

/** Scenes of the opened story. A dragged scene changes its place, or makes a hotspot on the picture */
export class SceneList extends Symbiote {

  /** The dragged scene is put before the scene with this position */
  #dropPosition = -1;

  init$ = {
    count: 0,
    rows: [],

    onRowClick: (e) => {
      let row = e.target.closest('cit-scene-row');
      if (row) {
        this.$['^onSceneOpen'](row.$.id);
      }
    },

    onDragStart: (e) => {
      this.$['^draggedSceneId'] = e.target.closest('cit-scene-row').$.id;
      e.dataTransfer.effectAllowed = 'copyMove';
      // Firefox does not start without data
      e.dataTransfer.setData('text/plain', '');
    },

    onDragOver: (e) => {
      let row = e.target.closest('cit-scene-row');
      if (!this.$['^draggedSceneId'] || !row) {
        return;
      }
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      let { top, height } = row.getBoundingClientRect();
      let isAfter = e.clientY > top + height / 2;
      this.#dropPosition = [...row.parentElement.children].indexOf(row) + (isAfter ? 1 : 0);
      this.ref.mark.style.top = `${row.offsetTop + (isAfter ? row.offsetHeight : 0)}px`;
      this.ref.mark.hidden = false;
    },

    onDragLeave: (e) => {
      if (!this.contains(e.relatedTarget)) {
        this.#clearMark();
      }
    },

    onDrop: (e) => {
      if (this.#dropPosition !== -1) {
        e.preventDefault();
        this.$['^onSceneMove'](this.$['^draggedSceneId'], this.#dropPosition);
      }
    },

    onDragEnd: () => {
      this.#clearMark();
      this.$['^draggedSceneId'] = '';
    },
  };

  #clearMark() {
    this.#dropPosition = -1;
    this.ref.mark.hidden = true;
  }

  #updateRows = () => {
    /** @type {Story | null} */
    let story = this.$['^story'];
    if (!story) {
      return;
    }
    this.$.count = story.scenes.length;
    this.$.rows = getSceneItems(story, {
      widgets: this.$['^widgets'],
      pathsById: this.$['^pathsById'],
      problems: this.$['^storyProblems'],
      sceneId: this.$['^sceneId'],
    }).map((item) => ({
      ...item,
      size: PICTURE_SIZE,
    }));
  };

  #updateVisibility = () => {
    this.toggleAttribute('hidden', !this.$['^isStoryShown'] || this.$['^areScenesFolded']);
  };

  renderCallback() {
    ['^storyProblems', '^pathsById'].forEach((name) => {
      this.sub(name, this.#updateRows, false);
    });
    this.sub('^sceneId', () => {
      this.#updateRows();
      this.querySelector('[row][current]')?.scrollIntoView({
        block: 'nearest',
      });
    });
    ['^isStoryShown', '^areScenesFolded'].forEach((name) => {
      this.sub(name, this.#updateVisibility);
    });
  }
}

SceneList.rootStyles = styles;
SceneList.template = template;

SceneList.reg('cit-scene-list');
