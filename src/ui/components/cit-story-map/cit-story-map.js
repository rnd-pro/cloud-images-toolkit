import Symbiote, { html } from '@symbiotejs/symbiote';
import { getScene } from '../../../iso/editStory.js';
import { icon } from '../../icon.js';
import { getSceneItems } from '../../sceneItems.js';
import { StageView } from '../../StageView.js';
import { CARD, createStoryMap, getLinePath, getPicturePlace } from '../../storyMap.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import '../cit-scene-picture/cit-scene-picture.js';
import { styles } from './css.js';

const SVG = 'http://www.w3.org/2000/svg';

/** A click can move the pointer a little */
const MIN_DRAG = 4;

/**
 * @param {string} name
 * @param {Record<string, string | boolean>} attributes
 * @param {Element[]} [content]
 */
function createSvg(name, attributes, content = []) {
  let el = document.createElementNS(SVG, name);
  Object.entries(attributes).filter(([, value]) => value !== false).forEach(([key, value]) => {
    el.setAttribute(key, value === true ? '' : String(value));
  });
  el.append(...content);
  return el;
}

/** Scenes of the opened story and the hotspots between them. A line dragged from one scene to another makes a new hotspot */
export class StoryMap extends Symbiote {

  /** @type {StageView} */
  #view;

  /** @type {ReturnType<typeof createStoryMap> | null} */
  #map = null;

  /**
   * The scene that a new line starts from
   * @type {{ id: string, x: number, y: number } | null}
   */
  #start = null;

  /** @type {any} */
  #target = null;

  #isDragged = false;

  /** @type {ReturnType<typeof createStoryMap>['lines']} */
  #lines = [];

  init$ = {
    cards: [],
    lostText: '',
    lostTop: '',
  };

  /**
   * @param {EventTarget} target
   * @returns {any}
   */
  #getCard(target) {
    return /** @type {Element | null} */ (target)?.closest('cit-map-card');
  }

  /** @returns {Story} */
  get #story() {
    return this.$['^story'];
  }

  /** @param {number} direction - 1 for a larger scale, -1 for a smaller one */
  zoomBy(direction) {
    this.#view.zoomBy(direction);
  }

  zoomToFit() {
    this.#view.zoomToFit();
  }

  zoomToActualSize() {
    this.#view.zoomToActualSize();
  }

  /** The actual size of the map is one CSS pixel, not one pixel of the screen */
  #showView = ({ scale, x, y }) => {
    this.ref.map.style.transform = `translate(${x}px, ${y}px) scale(${scale * window.devicePixelRatio})`;
  };

  /** @param {boolean} [isNew] */
  #update(isNew = false) {
    if (!this.$['^isMapShown']) {
      return;
    }
    this.#map = createStoryMap(this.#story);
    let { places, width, height, lostTop, lostCount } = this.#map;
    this.$.lostTop = `${lostTop}px`;
    this.$.lostText = lostCount ? `No way to ${lostCount === 1 ? 'this scene' : 'these scenes'}` : '';
    this.$.cards = getSceneItems(this.#story, {
      widgets: this.$['^widgets'],
      pathsById: this.$['^pathsById'],
      problems: this.$['^storyProblems'],
      sceneId: this.$['^sceneId'],
    }).map((item) => ({
      ...item,
      // The hotspots are in the first picture
      pictures: item.pictures.slice(0, 1),
      size: PREVIEW_SIZE,
      left: `${places.get(item.id).x}px`,
      top: `${places.get(item.id).y}px`,
    }));
    this.#showLines();
    this.#showSpots();
    let size = {
      width: width * window.devicePixelRatio,
      height: height * window.devicePixelRatio,
    };
    if (isNew) {
      this.#view.open(size);
    }
    this.#view.resize(size);
  }

  #showLines() {
    let { '^sceneId': sceneId, '^spotId': spotId, '^widgets': widgets } = this.$;
    // The lines of the opened scene are over the others
    this.#lines = this.#map.lines.toSorted((a, b) => Number(a.from === sceneId) - Number(b.from === sceneId));
    this.ref.lines.replaceChildren(...this.#lines.map((line) => createSvg('g', {
      line: true,
      from: line.from === sceneId,
      to: line.to === sceneId,
      current: line.from === sceneId && line.spotId === spotId,
      broken: !widgets[getScene(this.#story, line.to).widget]?.data,
    }, [
      createSvg('path', {
        d: line.path,
        area: true,
      }),
      createSvg('path', {
        d: line.path,
        way: true,
      }),
      createSvg('path', {
        d: line.arrow,
      }),
    ])));
  }

  /** The picture of a card shows only its middle, and its proportions are known after the loading */
  #showSpots = () => {
    if (!this.$['^isMapShown']) {
      return;
    }
    let { '^sceneId': sceneId, '^spotId': spotId, '^widgets': widgets } = this.$;
    let scene = getScene(this.#story, sceneId);
    let data = widgets[scene?.widget]?.data;
    let picture = /** @type {HTMLImageElement | null} */ (this.querySelector('[card][current] img'));
    if (!data || !picture?.naturalWidth) {
      this.ref.spots.replaceChildren();
      return;
    }
    let { naturalWidth, naturalHeight } = picture;
    let { edge, pictureWidth, pictureHeight } = CARD;
    let scale = Math.max(pictureWidth / naturalWidth, pictureHeight / naturalHeight);
    let card = this.#map.places.get(sceneId);
    this.ref.spots.replaceChildren(...scene.spots.flatMap((spot) => {
      let place = getPicturePlace(spot, data);
      let x = pictureWidth / 2 + (place?.x - .5) * naturalWidth * scale;
      let y = pictureHeight / 2 + (place?.y - .5) * naturalHeight * scale;
      return x >= 0 && x <= pictureWidth && y >= 0 && y <= pictureHeight ? [
        createSvg('circle', {
          cx: String(card.x + edge + x),
          cy: String(card.y + edge + y),
          r: spot.id === spotId ? '5' : '3.5',
          unplaced: Boolean(spot.isUnplaced),
        }),
      ] : [];
    }));
  };

  /** A scene that is chosen in the list can be outside of the window */
  #showCurrent() {
    let { size, view, stage } = this.#view;
    let place = this.#map?.places.get(this.$['^sceneId']);
    if (!place || !view) {
      return;
    }
    let scale = view.scale * window.devicePixelRatio;
    let left = view.x + place.x * scale;
    let top = view.y + place.y * scale;
    let isInside = left >= 0 && top >= 0 && left + CARD.width * scale <= stage.width && top + CARD.height * scale <= stage.height;
    if (!isInside) {
      this.#view.moveTo(
        (place.x + CARD.width / 2) * window.devicePixelRatio / size.width,
        (place.y + CARD.height / 2) * window.devicePixelRatio / size.height,
      );
    }
  }

  /** @param {PointerEvent} e */
  #dragLine(e) {
    let { id } = this.#start;
    let { x, y } = this.#view.getPoint(e);
    let { view } = this.#view;
    let scale = view.scale * window.devicePixelRatio;
    let place = this.#map.places.get(id);
    let end = {
      x: (x - view.x) / scale,
      y: (y - view.y) / scale,
    };
    let side = /** @type {-1 | 1} */ (end.x < place.x + CARD.width / 2 ? -1 : 1);
    this.ref.newLine.setAttribute('d', getLinePath({
      x: side > 0 ? place.x + CARD.width : place.x,
      y: place.y + CARD.edge + CARD.pictureHeight / 2,
    }, end, side, /** @type {-1 | 1} */ (-side)));

    let card = this.#getCard(document.elementFromPoint(e.clientX, e.clientY));
    this.#setTarget(card?.$.id === id ? null : card);
  }

  /** @param {any} card */
  #setTarget(card) {
    this.#target?.removeAttribute('target');
    this.#target = card;
    this.#target?.setAttribute('target', '');
  }

  #initClicks() {
    this.addEventListener('click', ({ target }) => {
      if (this.#isDragged || this.#view.isMoved) {
        return;
      }
      let card = this.#getCard(target);
      let line = /** @type {Element} */ (target).closest('[line]');
      if (card) {
        this.$['^onSceneOpen'](card.$.id);
      } else if (line) {
        let { from, spotId } = this.#lines[[...line.parentElement.children].indexOf(line)];
        this.$['^onSceneOpen'](from);
        this.$['^spotId'] = spotId;
      } else {
        this.$['^spotId'] = '';
      }
    });
    this.addEventListener('dblclick', ({ target }) => {
      if (this.#getCard(target)) {
        this.$['^onMapClose']();
      }
    });
  }

  #initLinks() {
    this.addEventListener('pointerdown', (e) => {
      let card = this.#getCard(e.target);
      this.#isDragged = false;
      // Without its widget it is not known what a hotspot can stay on
      this.#start = card && !card.$.isBroken && !e.button ? {
        id: card.$.id,
        x: e.clientX,
        y: e.clientY,
      } : null;
    });
    this.addEventListener('pointermove', (e) => {
      if (!this.#start) {
        return;
      }
      if (!this.#isDragged && Math.hypot(e.clientX - this.#start.x, e.clientY - this.#start.y) >= MIN_DRAG) {
        this.#isDragged = true;
        this.setPointerCapture(e.pointerId);
        this.setAttribute('linking', '');
      }
      if (this.#isDragged) {
        this.#dragLine(e);
      }
    });
    this.addEventListener('pointerup', () => {
      if (this.#isDragged && this.#target) {
        this.$['^onLinkAdd'](this.#start.id, this.#target.$.id);
      }
      this.#start = null;
    });
    this.addEventListener('lostpointercapture', () => {
      this.#start = null;
      this.#setTarget(null);
      this.removeAttribute('linking');
      this.ref.newLine.setAttribute('d', '');
    });
  }

  renderCallback() {
    this.#view = new StageView(this, {
      onChange: this.#showView,
      canMove: ({ target }) => !/** @type {Element} */ (target).closest('cit-map-card, [line]'),
    });
    this.#initClicks();
    this.#initLinks();
    this.addEventListener('load', this.#showSpots, true);
    this.sub('^isMapShown', () => {
      this.#update(true);
      this.#showCurrent();
    });
    ['^storyProblems', '^pathsById', '^spotId'].forEach((name) => {
      this.sub(name, () => this.#update(), false);
    });
    this.sub('^sceneId', () => {
      this.#update();
      this.#showCurrent();
    }, false);
  }

  destroyCallback() {
    this.#view.destroy();
  }
}

StoryMap.rootStyles = styles;

StoryMap.template = html`
<div map ref="map">
  <svg><g ref="lines"></g></svg>
  <div lost ${{textContent: 'lostText', 'style.top': 'lostTop'}}></div>
  <div itemize="cards" item-tag="cit-map-card">
    <template>
      <div card ${{'@current': 'isCurrent', '@title': 'name', 'style.left': 'left', 'style.top': 'top'}}>
        <cit-scene-picture ${{'$.size': 'size', '$.icon': 'icon', '$.isBroken': 'isBroken', '$.pictures': 'pictures'}}></cit-scene-picture>
        <div><span>{{name}}</span><small>{{note}}</small><span mark ${{'@hidden': '!isMarked'}}>${icon('error')}</span></div>
        <small>{{type}}</small>
      </div>
    </template>
  </div>
  <svg over><g ref="spots"></g><path ref="newLine"></path></svg>
</div>
`;

StoryMap.reg('cit-story-map');
