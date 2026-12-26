import { configs } from '../../../node/CFG.js';
import { addScenes, addSpot, countLinks, getScene, moveScene, removeScene, removeSpot, withScene, withSpot } from '../../../iso/editStory.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { moveSpotsWithImages } from '../../../iso/moveSpotsWithImages.js';
import { fitSpots } from '../../../iso/spotPlace.js';
import { areFilesSaved, createId, createStoryFiles } from '../../../iso/storyFiles.js';
import { getStoryProblems } from '../../../iso/storyProblems.js';
import { getStoriesQuestion } from '../../deleteQuestions.js';
import { EditHistory } from '../../EditHistory.js';
import { getStoryPage } from '../../getWidgetPage.js';
import { getStoryPictures } from '../../storyItems.js';
import { getWidgetName } from '../../widgetItems.js';
import { WsClient } from '../../WsClient.js';
import { getMapState } from './mapState.js';
import { getTimelineState } from './timelineState.js';

const NEW_STORY = 'New story';

/**
 * Saved stories, and the story that is opened in the editor instead of the list
 * @param {any} ui - `cit-ui`
 */
export function getStoryState(ui) {
  /** @type {EditHistory<Story>} */
  let history = new EditHistory();

  let listTop = 0;

  /** The opened story as it is on the disk */
  let savedText = '';

  /**
   * Own versions that are on their way to the disk
   * @type {string[]}
   */
  let sentTexts = [];

  let getCfg = () => configs[ui.$['APP/collectionIndex']];

  /** Files of the opened story as they should be on the disk */
  let getFiles = () => {
    let { story, storyId, widgets } = ui.$;
    return createStoryFiles(story, storyId, {
      imsUrlTemplate: getCfg().imsUrlTemplate,
      widgets,
    });
  };

  let updateStatus = () => {
    let { story, storyId, stories, widgets } = ui.$;
    let isSaved = Boolean(stories[storyId]?.files) && areFilesSaved(getFiles(), stories[storyId].files);
    ui.$.canRunStory = Boolean(widgets[story.scenes[0]?.widget]?.data);
    ui.$.isStorySaved = isSaved;
    ui.$.canSaveStory = !isSaved && ui.$.canRunStory;
    ui.$.storyStatus = isSaved ? 'saved' : 'not saved';
    ui.$.storyProblems = getStoryProblems(story, widgets);
    ui.$.storyInfo = `${getCountText(story.scenes.length, 'scene')}, ${getCountText(countLinks(story), 'link')}`;
  };

  /** @param {Story} story */
  let show = (story) => {
    let scene = getScene(story, ui.$.sceneId) || story.scenes[0];
    ui.$.story = story;
    if (ui.$.sceneId !== (scene?.id || '')) {
      ui.$.sceneId = scene?.id || '';
    }
    if (ui.$.spotId && !scene?.spots.some(({ id }) => id === ui.$.spotId)) {
      ui.$.spotId = '';
    }
    ui.$.canUndoStory = history.canUndo;
    ui.$.canRedoStory = history.canRedo;
    updateStatus();
  };

  /**
   * @param {Story} story
   * @param {string} [field] - quick changes of one field are one step
   * @param {boolean} [isDrag] - all changes with this field are one step
   */
  let change = (story, field, isDrag = false) => {
    history.add(story, field, isDrag);
    show(story);
  };

  /**
   * @param {Story} story
   * @param {string} [id]
   */
  let open = (story, id = '') => {
    history.reset(story);
    savedText = id && JSON.stringify(story);
    sentTexts = [];
    ui.$.storyId = id;
    ui.$.sceneId = '';
    ui.$.spotId = '';
    ui.$.isAddingSpot = false;
    ui.$.isTestRun = false;
    ui.$.isMapOpen = false;
    ui.$.editedSceneId = '';
    show(story);
    ui.$.selection = [];
    ui.$.isStoryOpen = true;
  };

  /** An agent, another window or git can change the opened story */
  let takeSavedStory = () => {
    let { story, storyId, stories } = ui.$;
    let saved = stories[storyId]?.story;
    let text = JSON.stringify(saved);
    if (!saved || text === savedText) {
      return;
    }
    let isSent = sentTexts.includes(text);
    let hasOwnChanges = JSON.stringify(story) !== savedText;
    savedText = text;
    sentTexts = sentTexts.slice(sentTexts.indexOf(text) + 1);
    if (isSent) {
      return;
    }
    if (hasOwnChanges) {
      ui.$.message = 'This story was changed outside of the editor. Your version stays here, saving it replaces the other one.';
    } else {
      change(saved);
      ui.$.message = 'This story was changed outside of the editor. Undo returns the previous version.';
    }
  };

  /**
   * @param {Story} story
   * @param {string[]} hashes
   * @returns {Story}
   */
  let withWidgets = (story, hashes) => {
    let scenes = hashes.map((hash) => ({
      // Visitors see this name on the hotspots
      name: getWidgetName(ui.$.widgets[hash].data, ui.$.pathsById, getSrcFolder(getCfg())).replace(/\.\w{2,5}$/, ''),
      widget: hash,
    }));
    return {
      ...addScenes(story, scenes),
      // The folder of a new story gets this name
      name: !story.scenes.length && story.name === NEW_STORY ? scenes[0].name : story.name,
    };
  };

  let hasUnsavedChanges = () => ui.$.isStoryOpen && ui.$.canUndoStory && !ui.$.isStorySaved;

  /** @returns {Promise<boolean>} */
  let canLeave = async () => !hasUnsavedChanges() || ui.$.ask({
    title: 'Close the story?',
    text: 'Its changes are not saved, and they will be lost.',
    actionText: 'Close without saving',
    isDangerous: true,
  });

  window.addEventListener('beforeunload', (e) => {
    if (hasUnsavedChanges()) {
      e.preventDefault();
    }
  });

  return {
    ...getTimelineState(ui),
    ...getMapState(ui),
    /** @type {Record<string, import('../../getStories.js').SavedStory>} */
    stories: {},
    storyQuery: '',

    isStoryOpen: false,
    /**
     * Each change of the opened story makes a new object
     * @type {Story | null}
     */
    story: null,
    /** Name of its folder. A new story gets it at the first saving */
    storyId: '',
    /** The shown scene */
    sceneId: '',
    /** The selected hotspot */
    spotId: '',
    storyStatus: '',
    storyInfo: '',
    isStorySaved: false,
    canSaveStory: false,
    /** The first scene has a widget */
    canRunStory: false,
    canUndoStory: false,
    canRedoStory: false,

    /** The next click on the picture makes a hotspot */
    isAddingSpot: false,
    /** The scene that is dragged from the list */
    draggedSceneId: '',
    isTestRun: false,
    /**
     * Scenes of the test run in the order of visits
     * @type {string[]}
     */
    visitedIds: [],
    /** The scene that takes the next version of the opened widget */
    editedSceneId: '',

    canLeaveStory: canLeave,

    /** The saved files or the widgets are changed */
    updateOpenedStory: () => {
      if (ui.$.isStoryOpen) {
        takeSavedStory();
        updateStatus();
      }
    },

    onStoryCreate: async () => {
      if (await canLeave()) {
        listTop = ui.ref.viewport.scrollTop;
        open({
          name: NEW_STORY,
          scenes: [],
        });
      }
    },

    onStoryCreateFromWidgets: async () => {
      let { selection, gridItems, widgets } = ui.$;
      let hashes = gridItems.map(({ id }) => id).filter((hash) => selection.includes(hash) && widgets[hash].data);
      if (!hashes.length || !await canLeave()) {
        return;
      }
      let story = withWidgets({
        name: NEW_STORY,
        scenes: [],
      }, hashes);
      ui.$['APP/uiCtx'] = 'stories';
      listTop = 0;
      open(story);
    },

    onStoryOpen: (/** @type {string} */ id) => {
      let { story, error } = ui.$.stories[id];
      if (error) {
        ui.$.message = `🔴 The story is damaged: ${error}`;
        return;
      }
      listTop = ui.ref.viewport.scrollTop;
      open(story, id);
    },

    onStoryClose: async () => {
      if (!await canLeave()) {
        return;
      }
      ui.$.isTestRun = false;
      ui.$.isStoryOpen = false;
      ui.$.editedSceneId = '';
      ui.ref.viewport.scrollTop = listTop;
      ui.$.selection = Object.hasOwn(ui.$.stories, ui.$.storyId) ? [ui.$.storyId] : [];
      ui.ref.grid.showSelection();
    },

    onStoryUndo: () => {
      show(history.step(-1));
    },

    onStoryRedo: () => {
      show(history.step(1));
    },

    onStoryRename: (/** @type {string} */ name) => {
      change({
        ...ui.$.story,
        name,
      }, 'name');
    },

    onStorySave: async () => {
      if (!ui.$.canSaveStory) {
        return;
      }
      ui.$.storyId ||= createId(ui.$.story.name, Object.keys(ui.$.stories), 'story');
      ui.$.canSaveStory = false;
      sentTexts.push(JSON.stringify(ui.$.story));
      await WsClient.send({
        cmd: 'SAVE_STORY',
        data: {
          id: ui.$.storyId,
          files: getFiles(),
          collectionIndex: ui.$['APP/collectionIndex'],
        },
      });
    },

    onStoriesDelete: async () => {
      let { selection, stories, widgets, pathsById } = ui.$;
      let isAgreed = await ui.$.ask(getStoriesQuestion({
        names: selection.map((id) => stories[id].story?.name || id),
        pictures: selection.flatMap((id) => stories[id].story ? getStoryPictures(stories[id].story, widgets, pathsById).slice(0, 1) : []),
      }));
      if (!isAgreed) {
        return;
      }
      for (let id of selection) {
        await WsClient.send({
          cmd: 'DELETE_STORY',
          data: {
            id,
            collectionIndex: ui.$['APP/collectionIndex'],
          },
        });
      }
    },

    onStoryTabOpen: () => {
      let { story, widgets } = ui.$;
      let used = Object.fromEntries(story.scenes.filter(({ widget }) => widgets[widget]?.data).map(({ widget }) => [widget, widgets[widget].data]));
      window.open(getStoryPage(story, used), '_blank');
    },

    onTestRun: () => {
      ui.$.isAddingSpot = false;
      ui.$.spotId = '';
      ui.$.visitedIds = [];
      ui.$.isTestRun = !ui.$.isTestRun;
    },

    onScenePickerOpen: () => {
      ui.ref.widgetPicker.open(ui.$.story.name);
    },

    onScenesAdd: (/** @type {string[]} */ hashes) => {
      let count = ui.$.story.scenes.length;
      change(withWidgets(ui.$.story, hashes));
      ui.$.onSceneOpen(ui.$.story.scenes[count].id);
    },

    onSceneOpen: (/** @type {string} */ sceneId) => {
      ui.$.spotId = '';
      ui.$.isAddingSpot = false;
      ui.$.sceneId = sceneId;
    },

    onSceneRename: (/** @type {string} */ name) => {
      change(withScene(ui.$.story, ui.$.sceneId, {
        name,
      }), `scene-${ui.$.sceneId}`);
    },

    onSceneMove: (/** @type {string} */ sceneId, /** @type {number} */ position) => {
      let story = moveScene(ui.$.story, sceneId, position);
      if (story.scenes.some(({ id }, index) => id !== ui.$.story.scenes[index].id)) {
        change(story);
      }
    },

    onSceneRemove: () => {
      let { story, sceneId } = ui.$;
      let result = removeScene(story, sceneId);
      let ownCount = countLinks({
        ...story,
        scenes: [
          getScene(story, sceneId),
        ],
      });
      let count = countLinks(story) - countLinks(result) - ownCount;
      let index = story.scenes.findIndex(({ id }) => id === sceneId);
      ui.$.sceneId = result.scenes[Math.min(index, result.scenes.length - 1)]?.id || '';
      change(result);
      if (count) {
        ui.$.message = `${getCountText(count, 'hotspot')} that opened this scene ${count === 1 ? 'is' : 'are'} removed too.`;
      }
    },

    /** Its next version goes to the scene, see `onWidgetSave` */
    onSceneWidgetEdit: async () => {
      let { story, sceneId, canLeaveWidget } = ui.$;
      if (await canLeaveWidget()) {
        ui.$['APP/uiCtx'] = 'ims';
        ui.$.onWidgetOpen(getScene(story, sceneId).widget);
        ui.$.editedSceneId = sceneId;
      }
    },

    onSceneWidgetSaved: (/** @type {string} */ hash) => {
      let { story, editedSceneId, widget, widgets } = ui.$;
      let scene = getScene(story, editedSceneId);
      if (scene.widget !== hash) {
        let { data } = widgets[scene.widget];
        let spots = moveSpotsWithImages(scene.spots, data, widget);
        change(withScene(story, editedSceneId, {
          widget: hash,
          spots: data.imsType === widget.imsType ? spots : fitSpots(spots, widget),
        }));
      }
    },

    /** The scene had no working widget */
    onSceneWidgetChange: (/** @type {string} */ sceneId, /** @type {string} */ hash) => {
      let { story, widgets } = ui.$;
      change(withScene(story, sceneId, {
        widget: hash,
        spots: fitSpots(getScene(story, sceneId).spots, widgets[hash].data),
      }));
    },

    onSpotToolClick: () => {
      ui.$.spotId = '';
      ui.$.isAddingSpot = !ui.$.isAddingSpot;
    },

    onSpotAdd: (/** @type {Omit<StorySpot, 'id'>} */ spot) => {
      let { story, spotId } = addSpot(ui.$.story, ui.$.sceneId, spot);
      ui.$.isAddingSpot = false;
      change(story);
      ui.$.spotId = spotId;
    },

    onSpotTextEdit: () => {
      ui.ref.storyPanel.editSpotText();
    },

    onSpotChange: (/** @type {Partial<StorySpot>} */ changes, dragId = '') => {
      let { story, sceneId, spotId } = ui.$;
      change(withSpot(story, sceneId, spotId, changes), dragId || `${sceneId}-${spotId}-${Object.keys(changes)}`, Boolean(dragId));
    },

    onSpotRemove: () => {
      let { story, sceneId, spotId } = ui.$;
      if (spotId) {
        change(removeSpot(story, sceneId, spotId));
      }
    },
  };
}

export default getStoryState;
