import Symbiote from '@symbiotejs/symbiote';
import { getWidgetPictures } from '../../widgetImages.js';
import { getWidgetType } from '../../widgetTypes.js';
import '../cit-preview/cit-preview.js';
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
    let sceneId = this.$['^sceneId'];
    this.$.count = story.scenes.length;
    this.$.rows = story.scenes.map(({ id, name, widget }, index) => {
      /** @type {WidgetData | undefined} */
      let data = this.$['^widgets'][widget]?.data;
      let pictures = data ? getWidgetPictures(data, this.$['^pathsById']) : [];
      let { name: type, icon } = getWidgetType(data?.imsType);
      return {
        id,
        name,
        type: data ? type : 'Deleted widget',
        note: index ? '' : 'First',
        pictures,
        hasPicture: pictures.length > 0,
        size: PICTURE_SIZE,
        icon: data ? pictures.length ? '' : icon : 'error',
        isBroken: !data,
        isCurrent: id === sceneId,
      };
    });
  };

  #updateVisibility = () => {
    this.toggleAttribute('hidden', !this.$['^isStoryShown'] || this.$['^areScenesFolded']);
  };

  renderCallback() {
    ['^story', '^widgets', '^pathsById'].forEach((name) => {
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
