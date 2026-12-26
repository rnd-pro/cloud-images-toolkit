import Symbiote, { html } from '@symbiotejs/symbiote';
import { ImsHotspots } from 'immersive-media-spots/wgt/hotspots/index.js';
import { ImsViewer } from 'immersive-media-spots/wgt/viewer/index.js';
import { getScene, getSpotPlace } from '../../../iso/editStory.js';
import { getDataUrl } from '../../../iso/getWidgetCode.js';
import { getWidgetUrlTemplate } from '../../getWidgetPage.js';
import { createStoryViewer } from '../../storyViewer.js';
import { styles } from './css.js';

/** The widget must not move together with a hotspot */
const START_EVENTS = [
  'pointerdown',
  'mousedown',
  'touchstart',
];

/** The opened scene with its hotspots, or a test run of the story */
export class StoryEditor extends Symbiote {

  /** @type {any} */
  #viewer = null;

  /** Hash of the shown widget */
  #shownHash = '';

  /** The scene that the visitor of the test run has opened */
  #visitedId = '';

  /** The viewer makes a new widget for each scene */
  #observer = new MutationObserver(() => {
    if (this.#widget && !this.#layers && !this.$['^isTestRun']) {
      this.#addLayers();
    }
  });

  /**
   * The selected hotspot has its own layer, so only it is drawn while it moves
   * @type {{ others: HTMLElement, selected: HTMLElement } | null}
   */
  #layers = null;

  /**
   * The dragged hotspot, it is not in the story yet
   * @type {StorySpot | null}
   */
  #draft = null;

  /** From the pointer to the middle of the dragged hotspot, in pixels */
  #offset = {
    x: 0,
    y: 0,
  };

  init$ = {
    hasPreview: false,
    canAddScenes: false,
    title: '',
    text: '',

    onPlaceMove: (/** @type {PointerEvent} */ e) => {
      let { x, y } = this.getBoundingClientRect();
      this.ref.tip.style.translate = `${e.clientX - x}px ${e.clientY - y}px`;
    },

    onPlaceClick: (/** @type {PointerEvent} */ e) => {
      this.$['^onSpotAdd']({
        label: 'Hotspot',
        ...getSpotPlace(e, this.#picture),
      });
      this.$['^onSpotTextEdit']();
    },
  };

  /** @returns {StoryScene | undefined} */
  get #scene() {
    let story = this.$['^story'];
    return story && getScene(story, this.$['^sceneId']);
  }

  /** @returns {WidgetData | undefined} */
  get #widgetData() {
    return this.$['^widgets'][this.#scene?.widget]?.data;
  }

  /** @returns {any} */
  get #widget() {
    return this.#viewer?.querySelector(`ims-${this.#widgetData?.imsType}`);
  }

  /** @returns {DOMRect} */
  get #picture() {
    let widget = this.#widget || this;
    return widget.pictureRect || widget.getBoundingClientRect();
  }

  /** @param {Error} error */
  #showError(error) {
    this.$.hasPreview = false;
    this.$.canAddScenes = false;
    this.$.title = 'The scene is not loaded';
    this.$.text = error.message;
  }

  #removeLayers() {
    Object.values(this.#layers || {}).forEach((layer) => layer.remove());
    this.#layers = null;
  }

  #removeViewer() {
    this.#observer.disconnect();
    this.#removeLayers();
    this.#viewer?.remove();
    this.#viewer = null;
    this.#shownHash = '';
  }

  /** @param {any} viewer */
  #showViewer(viewer) {
    this.#viewer = viewer;
    viewer.onError = (/** @type {Error} */ error) => this.#showError(error);
    this.#observer.observe(viewer, {
      childList: true,
    });
    this.ref.stage.append(viewer);
  }

  #addLayers() {
    this.#layers = {
      others: new ImsHotspots(),
      selected: new ImsHotspots(),
    };
    this.#layers.selected.toggleAttribute('selected', true);
    this.#updateLayers();
    this.#widget.append(...Object.values(this.#layers));
  }

  #updateLayers() {
    let spotId = this.#draft?.id ?? this.$['^spotId'];
    let spots = (this.#scene?.spots || []).filter(({ id }) => id !== this.#draft?.id).concat(this.#draft || []);
    Object.entries(this.#layers || {}).forEach(([name, layer]) => {
      layer.setAttribute('src-data', getDataUrl({
        imsType: 'hotspots',
        // A click selects a hotspot, so it must not open anything here
        spots: spots.filter(({ id }) => (id === spotId) === (name === 'selected')).map(({ action, url, emit, targetSrcData, ...spot }) => spot),
      }));
    });
  }

  /** @param {string} sceneId */
  #startRun(sceneId) {
    /** @type {Story} */
    let story = this.$['^story'];
    let widgets = Object.fromEntries(story.scenes.map(({ widget }) => [widget, this.$['^widgets'][widget]?.data]));
    this.#removeViewer();
    this.$['^visitedIds'] = [];
    this.#showViewer(createStoryViewer(story, widgets, {
      startId: sceneId,
      onSceneOpen: (id) => {
        this.#visitedId = id;
        this.$['^visitedIds'] = [...this.$['^visitedIds'], id];
        this.$['^sceneId'] = id;
      },
    }));
  }

  #updateRun() {
    let sceneId = this.$['^sceneId'];
    if (!this.#visitedId) {
      this.#startRun(this.$['^story'].scenes[0].id);
    } else if (sceneId !== this.#visitedId && this.#widgetData) {
      // The scene is chosen in the list
      this.#startRun(sceneId);
    }
  }

  #updateScene() {
    let { widget: hash } = this.#scene;
    let data = this.#widgetData;
    if (hash !== this.#shownHash || !this.#viewer) {
      if (!this.#viewer) {
        this.#showViewer(new ImsViewer());
      }
      // The hotspots must not be over the picture of the previous scene
      this.#removeLayers();
      this.#shownHash = hash;
      this.#viewer.$.urlTpl = getWidgetUrlTemplate(data.version);
      this.#viewer.setAttribute('src-data', getDataUrl(data));
    }
    this.#updateLayers();
  }

  #update = () => {
    if (!this.$['^isStoryShown']) {
      this.#removeViewer();
      return;
    }
    let hasScene = Boolean(this.#scene);
    this.$.hasPreview = Boolean(this.#widgetData);
    this.$.canAddScenes = !hasScene;
    this.$.title = hasScene ? 'The widget of this scene is deleted' : 'No scenes yet';
    this.$.text = hasScene ? '' : 'Scenes are saved widgets. Hotspots on their pictures open the next ones';
    if (!this.$.hasPreview) {
      this.#removeViewer();
    } else if (this.$['^isTestRun']) {
      this.#updateRun();
    } else {
      this.#updateScene();
    }
  };

  /** @param {Event} e */
  #getSpotId(e) {
    let el = /** @type {HTMLElement | undefined} */ (e.composedPath().find((target) => target instanceof HTMLElement && target.part.contains('spot')));
    return el?.dataset.id;
  }

  /** @param {PointerEvent} e */
  #startMove(e) {
    let spotId = this.#getSpotId(e);
    this.$['^spotId'] = spotId;
    this.#draft = this.#scene.spots.find(({ id }) => id === spotId);
    let { x, y, width, height } = this.#picture;
    this.#offset = {
      x: x + this.#draft.x * width - e.clientX,
      y: y + this.#draft.y * height - e.clientY,
    };
    this.setPointerCapture(e.pointerId);
  }

  /** @param {PointerEvent} e */
  #move({ clientX, clientY }) {
    this.#draft = {
      ...this.#draft,
      ...getSpotPlace({
        clientX: clientX + this.#offset.x,
        clientY: clientY + this.#offset.y,
      }, this.#picture),
    };
    this.#updateLayers();
  }

  #finishMove() {
    let draft = this.#draft;
    this.#draft = null;
    let spot = this.#scene?.spots.find(({ id }) => id === draft?.id);
    if (spot && spot !== draft) {
      this.$['^onSpotChange']({
        x: draft.x,
        y: draft.y,
      });
    }
  }

  #initMoving() {
    START_EVENTS.forEach((name) => {
      this.addEventListener(name, (e) => {
        if (this.$['^isTestRun'] || this.#getSpotId(e) === undefined) {
          return;
        }
        e.stopPropagation();
        if (e instanceof PointerEvent && !e.button) {
          this.#startMove(e);
        }
      }, true);
    });
    this.addEventListener('pointermove', (e) => {
      if (this.hasPointerCapture(e.pointerId)) {
        this.#move(e);
      }
    });
    this.addEventListener('lostpointercapture', () => this.#finishMove());
  }

  /** A scene from the list becomes a hotspot that opens it */
  #initDrop() {
    /** @param {(e: DragEvent, scene: StoryScene) => void} action */
    let createHandler = (action) => (/** @type {DragEvent} */ e) => {
      let sceneId = this.$['^draggedSceneId'];
      if (!sceneId) {
        return;
      }
      e.stopPropagation();
      if (this.$.hasPreview && !this.$['^isTestRun'] && sceneId !== this.$['^sceneId']) {
        e.preventDefault();
        action(e, getScene(this.$['^story'], sceneId));
      }
    };

    this.addEventListener('dragover', createHandler((e, { name }) => {
      e.dataTransfer.dropEffect = 'copy';
      this.#draft = {
        id: '',
        label: name,
        ...getSpotPlace(e, this.#picture),
      };
      this.#updateLayers();
    }));
    this.addEventListener('drop', createHandler((e, { id, name }) => {
      this.#draft = null;
      this.$['^onSpotAdd']({
        label: name,
        scene: id,
        ...getSpotPlace(e, this.#picture),
      });
    }));
    this.addEventListener('dragleave', createHandler((e) => {
      if (!this.contains(/** @type {Node | null} */ (e.relatedTarget))) {
        this.#draft = null;
        this.#updateLayers();
      }
    }));
  }

  /** Otherwise the same key closes the navigation graph and stops the test run */
  #initGraphClosing() {
    this.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.#viewer?.$.isGraphOpen) {
        e.stopPropagation();
        this.#viewer.$.isGraphOpen = false;
      }
    }, true);
  }

  renderCallback() {
    this.#initMoving();
    this.#initDrop();
    this.#initGraphClosing();
    ['^isStoryShown', '^isTestRun'].forEach((name) => {
      this.sub(name, () => {
        this.#removeViewer();
        this.#visitedId = '';
        this.#update();
      }, false);
    });
    ['^story', '^sceneId', '^widgets'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    this.sub('^spotId', () => this.#updateLayers(), false);
  }

  destroyCallback() {
    this.#removeViewer();
  }
}

StoryEditor.rootStyles = styles;

StoryEditor.template = html`
<div empty-state ${{'@hidden': 'hasPreview'}}>
  <div title>{{title}}</div>
  <div sub>{{text}}</div>
  <button ${{'@hidden': '!canAddScenes', onclick: '^onScenePickerOpen'}}>Add scenes</button>
</div>
<div stage ref="stage" ${{'@hidden': '!hasPreview', '@editing': '!^isTestRun'}}></div>
<div place ${{'@hidden': '!^isAddingSpot', onpointermove: 'onPlaceMove', onclick: 'onPlaceClick'}}>
  <span ref="tip">Click the place of the hotspot</span>
</div>
`;

StoryEditor.reg('cit-story-editor');
