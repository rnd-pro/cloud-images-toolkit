import Symbiote from '@symbiotejs/symbiote';
import { configs } from '../../../node/CFG.js';
import { countLinks, getScene, getSceneSources } from '../../../iso/editStory.js';
import { getCountText } from '../../../iso/getCountText.js';
import { areFilesSaved, createStoryFiles, getStoryCode } from '../../../iso/storyFiles.js';
import { getStoryProblems } from '../../../iso/storyProblems.js';
import { getPositions } from '../../../iso/spotTimeline.js';
import { getImageCount } from '../../../iso/widgetImageList.js';
import { DIFFERENT, formatDate, getCommonValue } from '../../getFacts.js';
import { initBlocks } from '../../initBlocks.js';
import { getSpotChanges, getSpotNote, getSpotSettings } from '../../spotSettings.js';
import { getStoryPictures } from '../../storyItems.js';
import { getWidgetType } from '../../widgetTypes.js';
import { PREVIEW_SIZE } from '../cit-preview/cit-preview.js';
import '../cit-facts/cit-facts.js';
import '../cit-setting-list/cit-setting-list.js';
import { styles } from './css.js';
import { template } from './tpl.js';

/** @typedef {import('../../getFacts.js').Fact} Fact */
/** @typedef {import('../cit-setting-list/cit-setting-list.js').ListSetting} ListSetting */

const MAX_THUMBS = 10;

/** @type {(name: string, text: string | number, value?: string) => Fact} */
let createFact = (name, text, value = '') => ({
  name,
  text: String(text),
  value,
});

/** Details of the selected stories, or of the opened one with its scene and hotspot */
export class StoryPanel extends Symbiote {

  init$ = {
    isList: true,
    caption: '',
    subject: '',
    /** @type {string[]} */
    pictures: [],
    pictureSize: PREVIEW_SIZE,
    hasPicture: false,
    /** @type {{ content: string[], size: number }[]} */
    thumbs: [],
    hasThumbs: false,
    /** @type {Fact[]} */
    facts: [],
    canOpen: false,
    canDelete: false,

    hasSpot: false,
    /** @type {ListSetting[]} */
    spotSettings: [],
    spotNote: '',
    canRemovePosition: false,
    hasScene: false,
    sceneName: '',
    /** @type {ListSetting[]} */
    sceneSettings: [],
    /** @type {Fact[]} */
    sceneFacts: [],
    canEditWidget: false,
    isRunning: false,
    isEditing: false,
    /** @type {Fact[]} */
    visitedFacts: [],
    /** @type {ListSetting[]} */
    storySettings: [],

    hasCode: false,
    embedCode: '',
    canCopyCode: false,
    codeNote: '',
    isAddressMissing: false,

    onOpen: () => {
      this.$['^onSelectionOpen']();
    },

    onSpotSetting: (/** @type {string} */ id, /** @type {any} */ value) => {
      this.$['^onSpotChange'](getSpotChanges(id, value));
    },

    onSceneSetting: (/** @type {string} */ id, /** @type {string} */ value) => {
      this.$['^onSceneRename'](value);
    },

    onStorySetting: (/** @type {string} */ id, /** @type {string} */ value) => {
      this.$['^onStoryRename'](value);
    },

    onCodeCopy: async () => {
      await navigator.clipboard.writeText(this.$.embedCode);
      this.$['^message'] = 'Embed code copied to clipboard.';
    },
  };

  constructor() {
    super();
    this.setAttribute('ui-ctx', 'stories');
  }

  /** @returns {Record<string, import('../../getStories.js').SavedStory>} */
  get #stories() {
    return this.$['^stories'];
  }

  /** @returns {string[]} */
  get #selection() {
    return this.$['^selection'].filter((id) => Object.hasOwn(this.#stories, id));
  }

  get #imsUrlTemplate() {
    return configs[this.$['APP/collectionIndex']].imsUrlTemplate;
  }

  /** @param {string} hash */
  #getWidget(hash) {
    /** @type {Record<string, WidgetFile>} */
    let widgets = this.$['^widgets'];
    return widgets[hash]?.data;
  }

  /** @param {string} id */
  #getPictures(id) {
    let { story } = this.#stories[id];
    return story ? getStoryPictures(story, this.$['^widgets'], this.$['^pathsById']) : [];
  }

  /** @param {string} id */
  #getFacts(id) {
    let { story, date, error } = this.#stories[id];
    let problemCount = story ? getStoryProblems(story, this.$['^widgets']).length : 0;
    return [
      ...story ? [
        createFact('Scenes', story.scenes.length),
        createFact('Links', countLinks(story)),
      ] : [
        createFact('Damaged story', error, error),
      ],
      ...problemCount ? [
        createFact('Problems', problemCount),
      ] : [],
      createFact('Saved', formatDate(date), date),
      createFact('Folder', id, id),
    ];
  }

  #updateSummary() {
    let ids = this.#selection;
    let isOne = ids.length === 1;
    this.$.caption = ids.length ? 'Selected' : 'Stories';
    this.$.canDelete = ids.length > 0;
    this.$.canOpen = isOne && Boolean(this.#stories[ids[0]].story);
    this.$.pictures = isOne ? this.#getPictures(ids[0]) : [];
    this.$.hasPicture = this.$.pictures.length > 0;
    this.$.hasThumbs = ids.length > 1;
    this.$.thumbs = ids.length > 1 ? ids.slice(0, MAX_THUMBS).map((id) => ({
      content: this.#getPictures(id).slice(0, 1),
      size: 60,
    })) : [];
    if (isOne) {
      this.$.subject = this.#stories[ids[0]].story?.name || ids[0];
      this.$.facts = this.#getFacts(ids[0]);
    } else if (ids.length) {
      this.$.subject = getCountText(ids.length, 'story');
      this.$.facts = [
        createFact('Saved', getCommonValue(ids.map((id) => formatDate(this.#stories[id].date))) ?? DIFFERENT),
      ];
    } else {
      this.$.subject = '';
      this.$.facts = [
        createFact('Stories', Object.keys(this.#stories).length),
      ];
    }
  }

  /** @param {Story} story */
  #updateScene(story) {
    let scene = getScene(story, this.$['^sceneId']);
    let spot = scene?.spots.find(({ id }) => id === this.$['^spotId']);
    this.$.hasScene = Boolean(scene);
    this.$.hasSpot = Boolean(spot);
    if (!scene) {
      return;
    }
    let data = this.#getWidget(scene.widget);
    let count = data && getWidgetType(data.imsType).hasImages ? getImageCount(data) : 0;
    let sources = getSceneSources(story, scene.id).map(({ name }) => name).join(', ');
    this.$.canEditWidget = Boolean(data);
    this.$.sceneName = scene.name;
    this.$.sceneSettings = [
      {
        id: 'name',
        name: 'Name',
        control: 'text',
        value: scene.name,
      },
    ];
    this.$.sceneFacts = [
      createFact('Widget', data ? [
        getWidgetType(data.imsType).name,
        ...count ? [getCountText(count, 'image')] : [],
      ].join(', ') : 'Deleted'),
      createFact('Hotspots', scene.spots.length),
      createFact('Opened from', sources || (scene === story.scenes[0] ? 'The start' : 'Nowhere'), sources),
    ];
    this.$.spotSettings = spot ? getSpotSettings(spot, {
      scenes: story.scenes.filter(({ id }) => id !== scene.id),
      imsType: data?.imsType,
      axis: this.$['^sceneAxis'],
    }) : [];
    this.#updatePosition();
  }

  /** What depends on the current state of the widget */
  #updatePosition = () => {
    let story = this.$['^story'];
    let scene = story && getScene(story, this.$['^sceneId']);
    let spot = scene?.spots.find(({ id }) => id === this.$['^spotId']);
    let axis = this.$['^sceneAxis'];
    // The map does not show the state of the widget
    let isMap = this.$['^isMapShown'];
    let positions = spot && axis && !isMap ? getPositions(spot, axis) : [];
    this.$.spotNote = !spot || isMap && !spot.isUnplaced
      ? ''
      : getSpotNote(spot, axis, this.$['^canAnchorSpots'], this.#getWidget(scene.widget));
    this.$.canRemovePosition = positions.length > 1 && positions.some(({ value }) => value === this.$['^sceneValue']);
  };

  /** @param {Story} story */
  #updateStory(story) {
    this.$.isRunning = this.$['^isTestRun'];
    this.$.isEditing = !this.$.isRunning;
    this.$.visitedFacts = this.$['^visitedIds'].map((/** @type {string} */ id, /** @type {number} */ index) => {
      return createFact(String(index + 1), getScene(story, id)?.name || id);
    });
    this.$.storySettings = [
      {
        id: 'name',
        name: 'Name',
        control: 'text',
        value: story.name,
      },
    ];
  }

  /**
   * @param {string} id
   * @param {Story} story
   * @param {boolean} isSaved
   */
  #updateCode(id, story, isSaved) {
    let [start] = story.scenes;
    this.$.isAddressMissing = !this.#imsUrlTemplate;
    this.$.canCopyCode = Boolean(this.#imsUrlTemplate && isSaved && id);
    this.$.embedCode = this.#imsUrlTemplate ? getStoryCode(id || '...', this.#imsUrlTemplate) : '';
    if (!this.#imsUrlTemplate) {
      this.$.codeNote = 'Set Widget URL in the settings: a page has to know where the files of the story are';
    } else if (start && !this.#getWidget(start.widget)) {
      this.$.codeNote = 'The widget of the first scene is deleted. Put another scene first to save the story';
    } else {
      this.$.codeNote = 'Save the story to use this code';
    }
  }

  #update = () => {
    this.$.isList = !this.$['^isStoryOpen'];
    if (this.$.isList) {
      this.$.hasSpot = false;
      this.$.hasScene = false;
      this.$.isRunning = false;
      this.$.isEditing = false;
      this.#updateSummary();
      let [id] = this.#selection;
      let { story, files } = this.#stories[id] || {};
      this.$.hasCode = this.$.canOpen;
      if (this.$.hasCode) {
        // The address of the widgets can be changed after the last saving
        this.#updateCode(id, story, areFilesSaved(createStoryFiles(story, id, {
          imsUrlTemplate: this.#imsUrlTemplate,
          widgets: this.$['^widgets'],
        }), files));
      }
      return;
    }
    let story = this.$['^story'];
    this.$.canDelete = false;
    this.#updateScene(story);
    this.#updateStory(story);
    this.$.hasCode = this.$.isEditing;
    this.#updateCode(this.$['^storyId'], story, this.$['^isStorySaved']);
  };

  editSpotText() {
    /** @type {HTMLInputElement} */ (this.ref.spotSettings.querySelector('input')).select();
  }

  renderCallback() {
    initBlocks(this);
    ['selection', 'stories', 'widgets', 'isStoryOpen', 'story', 'sceneId', 'spotId', 'isTestRun', 'visitedIds', 'isStorySaved', 'storyId', 'sceneAxis'].forEach((name) => {
      this.sub(`^${name}`, this.#update, false);
    });
    ['sceneValue', 'canAnchorSpots', 'isMapShown'].forEach((name) => {
      this.sub(`^${name}`, this.#updatePosition, false);
    });
    this.#update();
  }
}

StoryPanel.rootStyles = styles;
StoryPanel.template = template;

StoryPanel.reg('cit-story-panel');
