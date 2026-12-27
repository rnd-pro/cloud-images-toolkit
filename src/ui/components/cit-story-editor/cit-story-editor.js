import Symbiote, { html } from '@symbiotejs/symbiote';
import { ImsViewer } from 'immersive-media-spots/wgt/viewer/index.js';
import { getScene, getSpotPlace } from '../../../iso/editStory.js';
import { getDataUrl } from '../../../iso/getWidgetCode.js';
import { getSpotAxis, toAxisValue } from '../../../iso/spotAxis.js';
import { createSpotPlace } from '../../../iso/spotPlace.js';
import { addPosition, getSpotId, getSpotPath } from '../../../iso/spotTimeline.js';
import { getWidgetUrlTemplate } from '../../getWidgetPage.js';
import { getDuration, getEditedWidget, pauseWidget, seekWidget } from '../../sceneWidget.js';
import { createStoryViewer } from '../../storyViewer.js';
import { styles } from './css.js';
import { SpotLayers } from './SpotLayers.js';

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

  /** @type {'' | 'edit' | 'run'} */
  #mode = '';

  /** The scene that the visitor of the test run has opened */
  #visitedId = '';

  /** The viewer makes a new widget for each scene */
  #observer = new MutationObserver(() => {
    if (this.#widget && !this.#layers.isShown && !this.$['^isTestRun']) {
      this.#addLayers();
    }
  });

  #layers = new SpotLayers();

  /**
   * The dragged hotspot, it is not in the story yet
   * @type {StorySpot | null}
   */
  #draft = null;

  /**
   * What the drag changes in the hotspot
   * @type {Partial<StorySpot> | null}
   */
  #changes = null;

  #frameId = 0;

  /** From the pointer to the middle of the dragged hotspot, in pixels */
  #offset = {
    x: 0,
    y: 0,
  };

  init$ = {
    hasPreview: false,
    canAddScenes: false,
    canChooseWidget: false,
    title: '',
    text: '',

    onPlaceMove: (/** @type {PointerEvent} */ e) => {
      let { x, y } = this.getBoundingClientRect();
      this.ref.tip.style.translate = `${e.clientX - x}px ${e.clientY - y}px`;
    },

    onPlaceClick: (/** @type {PointerEvent} */ e) => {
      let place = this.#getPlaceChanges(e);
      if (place) {
        this.$['^onSpotAdd']({
          label: 'Hotspot',
          ...place,
        });
        this.$['^onSpotTextEdit']();
      }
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

  /** @returns {SpotAxis | null} */
  get #axis() {
    return this.$['^sceneAxis'];
  }

  /** @returns {number} */
  get #value() {
    return this.$['^sceneValue'];
  }

  /** @returns {StorySpot | undefined} */
  get #selectedSpot() {
    return this.#draft || this.#scene?.spots.find(({ id }) => id === this.$['^spotId']);
  }

  /** @param {Error} error */
  #showError(error) {
    this.$.hasPreview = false;
    this.$.canAddScenes = false;
    this.$.canChooseWidget = false;
    this.$.title = 'The scene is not loaded';
    this.$.text = error.message;
  }

  #removeViewer() {
    cancelAnimationFrame(this.#frameId);
    this.#frameId = 0;
    this.#observer.disconnect();
    this.#layers.remove();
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
    this.#layers.add(this.#widget);
    this.#updateLayers();
    this.$['^canAnchorSpots'] = Boolean(this.#axis || this.#widget.getAnchor);
  }

  #updateLayers() {
    let selected = this.#selectedSpot;
    this.#layers.update({
      others: (this.#scene?.spots || []).filter(({ id }) => id !== selected?.id),
      selected,
      axis: this.#axis,
      value: this.#value,
    });
  }

  /** @param {number} value */
  #setValue(value) {
    if (value !== this.#value) {
      this.$['^positionValue'] = null;
      this.$['^sceneValue'] = value;
      this.#layers.setValue(value);
    }
  }

  /** @param {number} [duration] */
  #updateAxis(duration) {
    let axis = getSpotAxis(this.#widgetData, duration);
    if (JSON.stringify(axis) !== JSON.stringify(this.#axis)) {
      this.$['^sceneAxis'] = axis;
    }
  }

  /** The widget does not tell about each change of its state and its size */
  #watchWidget = () => {
    this.#frameId = requestAnimationFrame(this.#watchWidget);
    let widget = this.#widget;
    if (!widget || !this.#axis) {
      return;
    }
    if (this.#axis.stateKey === 'time') {
      this.#updateAxis(getDuration(widget) || undefined);
    }
    this.#setValue(toAxisValue(widget.hotspotState[this.#axis.stateKey] || 0, this.#axis));
    this.#layers.placePath(this.#picture, widget.getBoundingClientRect());
  };

  /** @param {number} value - of the timeline */
  seek(value) {
    if (this.#widget) {
      seekWidget(this.#widget, value);
      this.#setValue(value);
    }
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
      this.#layers.remove();
      this.#shownHash = hash;
      this.#viewer.$.urlTpl = getWidgetUrlTemplate(data.version);
      this.#viewer.setAttribute('src-data', getDataUrl(getEditedWidget(data)));
      this.#updateAxis();
    }
    this.#frameId ||= requestAnimationFrame(this.#watchWidget);
    this.#updateLayers();
  }

  #update = () => {
    if (!this.#mode) {
      this.#removeViewer();
      // The panel shows the hotspots of the scene that is selected in the map
      this.#updateAxis();
      return;
    }
    let hasScene = Boolean(this.#scene);
    this.$.hasPreview = Boolean(this.#widgetData);
    this.$.canAddScenes = !hasScene;
    this.$.canChooseWidget = hasScene && this.#mode === 'edit';
    this.$.title = hasScene ? `The widget of this scene is ${this.$['^widgets'][this.#scene.widget] ? 'damaged' : 'deleted'}` : 'No scenes yet';
    this.$.text = hasScene ? '' : 'Scenes are saved widgets. Hotspots on their pictures open the next ones';
    if (!this.$.hasPreview) {
      this.#removeViewer();
    } else if (this.#mode === 'run') {
      this.#updateRun();
    } else {
      this.#updateScene();
    }
  };

  /**
   * @param {Pick<MouseEvent, 'clientX' | 'clientY'>} point
   * @param {StorySpot} [spot]
   * @returns {Partial<StorySpot> | null} changes of the hotspot or fields of a new one, null when there is nothing under the point that it could stay on
   */
  #getPlaceChanges(point, spot) {
    let place = getSpotPlace(point, this.#picture);
    if (this.#axis) {
      return !spot || spot.isUnplaced
        ? createSpotPlace(this.#axis, this.#value, place)
        : addPosition(spot, this.#value, place, this.#axis);
    }
    if (!this.#widget?.getAnchor) {
      return {
        ...place,
        anchor: undefined,
      };
    }
    let anchor = this.#widget.getAnchor(place);
    return anchor && {
      anchor,
      x: undefined,
      y: undefined,
    };
  }

  /**
   * @param {StorySpot} spot
   * @returns {{ x: number, y: number } | null}
   */
  #getCurrentPlace(spot) {
    if (spot.anchor) {
      return this.#widget.getAnchorPosition(spot.anchor);
    }
    return spot.positions ? getSpotPath(spot, this.#axis)(this.#value) : /** @type {{ x: number, y: number }} */ (spot);
  }

  /** @param {Event} e */
  #getSpotId(e) {
    let el = /** @type {HTMLElement | undefined} */ (e.composedPath().find((target) => target instanceof HTMLElement && target.part.contains('spot')));
    return el && getSpotId(el.dataset.id);
  }

  /** @param {PointerEvent} e */
  #startMove(e) {
    let spotId = this.#getSpotId(e);
    this.$['^spotId'] = spotId;
    pauseWidget(this.#widget);
    let spot = this.#scene.spots.find(({ id }) => id === spotId);
    let place = this.#getCurrentPlace(spot);
    if (!place) {
      return;
    }
    let { x, y, width, height } = this.#picture;
    this.#draft = spot;
    this.#offset = {
      x: x + place.x * width - e.clientX,
      y: y + place.y * height - e.clientY,
    };
    this.setPointerCapture(e.pointerId);
  }

  /** @param {PointerEvent} e */
  #move({ clientX, clientY }) {
    this.#changes = this.#getPlaceChanges({
      clientX: clientX + this.#offset.x,
      clientY: clientY + this.#offset.y,
    }, this.#draft) || this.#changes;
    this.#draft = {
      ...this.#draft,
      ...this.#changes,
    };
    this.#updateLayers();
  }

  #finishMove() {
    let changes = this.#changes;
    this.#draft = null;
    this.#changes = null;
    if (changes && this.#selectedSpot) {
      this.$['^onSpotChange']({
        ...changes,
        isUnplaced: undefined,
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
      let place = this.#getPlaceChanges(e);
      this.#draft = place && {
        id: '',
        label: name,
        ...place,
      };
      this.#updateLayers();
    }));
    this.addEventListener('drop', createHandler((e, { id, name }) => {
      let place = this.#getPlaceChanges(e);
      this.#draft = null;
      if (place) {
        this.$['^onSpotAdd']({
          label: name,
          scene: id,
          ...place,
        });
      }
    }));
    this.addEventListener('dragleave', createHandler((e) => {
      if (!this.contains(/** @type {Node | null} */ (e.relatedTarget))) {
        this.#draft = null;
        this.#updateLayers();
      }
    }));
  }

  /** Hotspots are placed on the cover of a YouTube video, the player would hide them */
  #initCover() {
    this.ref.stage.addEventListener('click', (e) => {
      if (this.#widgetData?.youtubeId && !this.$['^isTestRun']) {
        e.stopPropagation();
      }
    }, true);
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
    this.#initCover();
    this.#initGraphClosing();
    ['^isSceneShown', '^isTestRun'].forEach((name) => {
      this.sub(name, () => {
        /** @type {typeof this.#mode} */
        let mode = !this.$['^isSceneShown'] ? '' : this.$['^isTestRun'] ? 'run' : 'edit';
        // Both can change at once
        if (mode !== this.#mode) {
          this.#mode = mode;
          this.#removeViewer();
          this.#visitedId = '';
          this.#update();
        }
      }, false);
    });
    ['^story', '^sceneId', '^widgets'].forEach((name) => {
      this.sub(name, this.#update, false);
    });
    ['^spotId', '^sceneAxis'].forEach((name) => {
      this.sub(name, () => this.#updateLayers(), false);
    });
    this.sub('^spotId', () => {
      this.$['^positionValue'] = null;
    }, false);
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
  <button ${{'@hidden': '!canChooseWidget', onclick: '^onSceneWidgetChoose'}}>Choose widget</button>
</div>
<div stage ref="stage" ${{'@hidden': '!hasPreview', '@editing': '!^isTestRun'}}></div>
<div place ${{'@hidden': '!^isAddingSpot', onpointermove: 'onPlaceMove', onclick: 'onPlaceClick'}}>
  <span ref="tip">Click the place of the hotspot</span>
</div>
`;

StoryEditor.reg('cit-story-editor');
