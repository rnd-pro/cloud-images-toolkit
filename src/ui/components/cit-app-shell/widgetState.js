import { getHash } from '../../../iso/getHash.js';
import { configs } from '../../../node/CFG.js';
import { createVideoWidget } from '../../../iso/createVideoWidget.js';
import { createWidgetData } from '../../../iso/createWidgetData.js';
import { getImgUrl } from '../../../iso/getImgUrl.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { sortBySubNumber } from '../../../iso/sortBySubNumber.js';
import { getImageCount, getImageListName } from '../../../iso/widgetImageList.js';
import { getWidgetsQuestion } from '../../deleteQuestions.js';
import { EditHistory } from '../../EditHistory.js';
import { getLibraryConfig } from '../../library.js';
import { getWidgetImages, orderImages } from '../../widgetImages.js';
import { getWidgetItems, getWidgetName } from '../../widgetItems.js';
import { getWidgetPage } from '../../getWidgetPage.js';
import { getWidgetType, WIDGET_TYPES } from '../../widgetTypes.js';
import { WsClient } from '../../WsClient.js';

/** @param {WidgetData} data */
function hasContent(data) {
  let { imsType, sources, hlsSrc, youtubeId } = data;
  let isFileType = getWidgetType(imsType).hasImages || ['model', 'video', 'audio'].includes(imsType);
  return !isFileType || Boolean(getImageCount(data) || sources?.length || hlsSrc || youtubeId);
}

/**
 * Saved widgets, and the widget that is opened in the editor instead of the list
 * @param {any} ui - `cit-ui`
 */
export function getWidgetState(ui) {
  /** @type {EditHistory<WidgetData>} */
  let history = new EditHistory();

  let listTop = 0;

  /** Name of the file that the opened widget is read from */
  let openedHash = '';

  let getCfg = () => configs[ui.$['APP/collectionIndex']];

  /** @param {string} json */
  let getWidgetHash = async (json) => {
    // The name of a file that was not made by CIT can be anything
    let isSameFile = json === JSON.stringify(ui.$.widgets[openedHash]?.data);
    return isSameFile ? openedHash : await getHash(json);
  };

  let updateStatus = () => {
    let { widget, widgetName, widgetHash, widgets, widgetError } = ui.$;
    let isSaved = Object.hasOwn(widgets, widgetHash);
    let typeName = getWidgetType(widget.imsType).name;
    ui.$.isWidgetSaved = isSaved;
    ui.$.canSaveWidget = !isSaved && !widgetError && hasContent(widget);
    ui.$.hasWidgetContent = hasContent(widget);
    // A widget without files is named by its type
    ui.$.widgetStatus = `${typeName === widgetName ? '' : `${typeName}, `}${isSaved ? 'saved' : 'not saved'}`;
  };

  let refresh = async () => {
    let { widget, pathsById } = ui.$;
    ui.$.widgetName = getWidgetName(widget, pathsById, getSrcFolder(getCfg()));
    let hash = await getWidgetHash(JSON.stringify(widget));
    if (widget === ui.$.widget) {
      ui.$.widgetHash = hash;
      updateStatus();
    }
  };

  /** @param {WidgetData} data */
  let show = (data) => {
    let count = getImageCount(data);
    ui.$.widget = data;
    ui.$.widgetError = '';
    ui.$.widgetImages = ui.$.widgetImages.filter((index) => index < count);
    ui.$.canUndoWidget = history.canUndo;
    ui.$.canRedoWidget = history.canRedo;
    refresh();
  };

  /**
   * @param {WidgetData} data
   * @param {string} [hash]
   */
  let open = (data, hash = '') => {
    openedHash = hash;
    history.reset(data);
    ui.$.widgetHash = '';
    ui.$.widgetImages = [];
    ui.$.editedSceneId = '';
    show(data);
    ui.$.selection = [];
    ui.$.isWidgetOpen = true;
  };

  /** @param {() => WidgetData} createData */
  let openNew = async (createData) => {
    if (!await canLeave() || !await ui.$.canLeaveImage()) {
      return;
    }
    // The new tab has other images and no selection
    let data = createData();
    ui.$['APP/uiCtx'] = 'ims';
    listTop = 0;
    open(data);
  };

  let hasUnsavedChanges = () => {
    let { isWidgetOpen, isWidgetSaved, canUndoWidget, widgetError } = ui.$;
    return isWidgetOpen && (canUndoWidget && !isWidgetSaved || Boolean(widgetError));
  };

  /** @returns {Promise<boolean>} */
  let canLeave = async () => !hasUnsavedChanges() || ui.$.ask({
    title: 'Close the widget?',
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
    /** @type {Record<string, WidgetFile>} */
    widgets: {},
    widgetQuery: '',
    /** @type {string[]} */
    widgetTypes: [],
    /**
     * Paths of the images by their CDN IDs, and of the videos for the widgets
     * @type {Map<string, string>}
     */
    pathsById: new Map(),

    isWidgetOpen: false,
    /**
     * Each change of the opened widget makes a new object
     * @type {WidgetData | null}
     */
    widget: null,
    widgetHash: '',
    widgetName: '',
    widgetStatus: '',
    isWidgetSaved: false,
    canSaveWidget: false,
    hasWidgetContent: false,
    canUndoWidget: false,
    canRedoWidget: false,
    /** The reason why the edited JSON can not be used */
    widgetError: '',
    /**
     * Positions of the images that are selected in the opened widget
     * @type {number[]}
     */
    widgetImages: [],

    newWidgetItems: Object.entries(WIDGET_TYPES).map(([value, { name, icon }]) => ({
      value,
      name,
      mark: icon,
      hint: '',
      hasLine: false,
    })),

    /** The list of widgets is changed */
    updateOpenedWidget: () => {
      if (ui.$.isWidgetOpen) {
        refresh();
      }
    },

    canLeaveWidget: canLeave,

    onWidgetCreate: (/** @type {string} */ type) => openNew(() => {
      let imgPaths = ui.$['APP/uiCtx'] === 'images' ? sortBySubNumber([...ui.$.selection]) : [];
      return createWidgetData(type, getCfg(), imgPaths.map((imgPath) => ui.$.images[imgPath].cdnId));
    }),

    onVideoWidgetCreate: () => openNew(() => {
      let { images, selection, libraryId } = ui.$;
      return createVideoWidget(images[selection[0]], getLibraryConfig(libraryId), getCfg());
    }),

    onWidgetOpen: (/** @type {string} */ hash) => {
      let { data, error } = ui.$.widgets[hash];
      if (error) {
        ui.$.message = `🔴 The file is damaged: ${error}`;
        return;
      }
      listTop = ui.ref.viewport.scrollTop;
      open(data, hash);
    },

    onWidgetClose: async () => {
      if (!await canLeave()) {
        return;
      }
      ui.$.isWidgetOpen = false;
      if (ui.$.editedSceneId) {
        ui.$.editedSceneId = '';
        ui.$['APP/uiCtx'] = 'stories';
        return;
      }
      ui.ref.viewport.scrollTop = listTop;
      ui.$.selection = Object.hasOwn(ui.$.widgets, openedHash) ? [openedHash] : [];
      ui.ref.grid.showSelection();
    },

    onWidgetChange: (/** @type {WidgetData} */ data, /** @type {string} */ field) => {
      if (JSON.stringify(data) !== JSON.stringify(ui.$.widget)) {
        history.add(data, field);
      }
      show(data);
    },

    onMapViewUse: () => {
      let view = ui.ref.widgetEditor.getMapView();
      if (view) {
        ui.$.onWidgetChange({
          ...ui.$.widget,
          ...view,
        });
      } else {
        ui.$.message = '🔴 The map is not loaded, or its IMS version is older than 1.6.0. You can choose another version in the settings.';
      }
    },

    onWidgetError: (/** @type {string} */ error) => {
      ui.$.widgetError = error;
      updateStatus();
    },

    onWidgetUndo: () => {
      show(history.step(-1));
    },

    onWidgetRedo: () => {
      show(history.step(1));
    },

    onWidgetSave: async () => {
      let { widget, widgetHash, canSaveWidget } = ui.$;
      if (!canSaveWidget) {
        return;
      }
      openedHash = widgetHash;
      await WsClient.send({
        cmd: 'SAVE_IMS',
        data: {
          hash: widgetHash,
          srcData: widget,
          collectionIndex: ui.$['APP/collectionIndex'],
        },
      });
      if (ui.$.editedSceneId) {
        ui.$.onSceneWidgetSaved(widgetHash);
      }
    },

    onWidgetsDelete: async () => {
      let { selection, widgets, pathsById, stories } = ui.$;
      let items = getWidgetItems(widgets, {
        pathsById,
        srcFolder: getSrcFolder(getCfg()),
        query: '',
        types: [],
        sortBy: 'name',
        isSortReversed: false,
      }).filter(({ id }) => selection.includes(id));
      let isAgreed = await ui.$.ask(getWidgetsQuestion({
        names: items.map(({ name }) => name),
        pictures: items.flatMap(({ pictures }) => pictures.slice(0, 1)),
        storyNames: Object.values(stories)
          .filter(({ story }) => story?.scenes.some(({ widget }) => selection.includes(widget)))
          .map(({ story }) => story.name),
      }));
      if (!isAgreed) {
        return;
      }
      for (let hash of selection) {
        await WsClient.send({
          cmd: 'DELETE_IMS',
          data: {
            hash,
            collectionIndex: ui.$['APP/collectionIndex'],
          },
        });
      }
    },

    onWidgetTabOpen: () => {
      try {
        window.open(getWidgetPage(ui.$.widget, ui.$.widgetName), '_blank');
      } catch (error) {
        ui.$.message = `🔴 ${error.message}`;
      }
    },

    onWidgetPickerOpen: () => {
      let imgPath = getWidgetImages(ui.$.widget, ui.$.pathsById).find((source) => Object.hasOwn(ui.$.images, source));
      ui.ref.picker.open(ui.$.widgetName, imgPath || ui.$.folder, ui.$.onWidgetImagesAdd);
    },

    onWidgetImagesAdd: (/** @type {string[]} */ imgPaths) => {
      let { widget, images } = ui.$;
      let listName = getImageListName(widget);
      let cfg = getCfg();
      let added = imgPaths.map((imgPath) => {
        let { cdnId } = images[imgPath];
        return listName === 'cdnIdList' ? cdnId : getImgUrl(cfg, cdnId, cfg.variants.at(-1));
      });
      let count = getImageCount(widget);
      ui.$.onWidgetChange({
        ...widget,
        [listName]: [...widget[listName] || [], ...added],
      });
      ui.$.widgetImages = added.map((_, index) => count + index);
    },

    onWidgetImagesRemove: () => {
      let removed = new Set(ui.$.widgetImages);
      if (!removed.size) {
        return;
      }
      let order = [...Array(getImageCount(ui.$.widget)).keys()].filter((index) => !removed.has(index));
      ui.$.widgetImages = [];
      ui.$.onWidgetChange(orderImages(ui.$.widget, order));
    },
  };
}

export default getWidgetState;
