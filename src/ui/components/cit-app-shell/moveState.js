import { getCollectionIndex, isVideoId } from '../../../iso/collectionId.js';
import { getCountText } from '../../../iso/getCountText.js';
import { getSrcFolder } from '../../../iso/getSrcFolder.js';
import { findWidgetVideo, getMovedVideos, getMovedWidgets } from '../../../iso/movedVideos.js';
import { getPageUrl, isOnOtherService } from '../../../iso/serviceConfig.js';
import { getSpotAxis } from '../../../iso/spotAxis.js';
import { getStories } from '../../getStories.js';
import { getWidgets } from '../../getWidgets.js';
import { getLibraryConfig, getServiceOf, getShownVersion, getVideoService } from '../../library.js';
import { getMovePlan, getMoveQuestion, getMoveText, getOtherServiceNames, getWidgetsQuestion, isActive } from '../../videoMove.js';
import { getWidgetName } from '../../widgetItems.js';
import { WsClient } from '../../WsClient.js';

/** @param {any} ui - `cit-ui` */
let getPlan = (ui, paths = Object.keys(ui.$.images)) => getMovePlan(ui.$.images, paths, getLibraryConfig(ui.$.libraryId), ui.$.tasks);

/**
 * Videos that are still on another service after a change of the settings
 * @param {any} ui - `cit-ui`
 */
export function getMoveState(ui) {
  /**
   * @param {WsCmdType} cmd
   * @param {object} [params]
   */
  let send = (cmd, params) => WsClient.request(cmd, {
    collectionIndex: ui.$.libraryId,
    ...params,
  }).catch((error) => {
    ui.$.message = `🔴 ${error.message}`;
  });

  return {
    /** Name of the service that has the shown video, or its shown version */
    videoServiceName: '',
    /** Empty if nobody can watch the video, or if the config has no settings of its service any more */
    videoPageUrl: '',
    moveText: '',
    canMove: false,
    /** @type {Record<string, WidgetData>} New data of the widgets that still play the old videos */
    movedWidgets: {},
    movedWidgetsText: '',

    onMove: async (/** @type {string[]} */ paths) => {
      let plan = getPlan(ui, paths);
      let isAgreed = plan.movable.length && await ui.$.ask(getMoveQuestion({
        plan,
        videos: ui.$.images,
        service: getVideoService(ui.$.libraryId),
      }));
      if (isAgreed) {
        send('MOVE_VIDEOS', {
          selection: plan.movable,
        });
      }
    },

    onAllMove: () => ui.$.onMove(),

    onSelectionMove: () => ui.$.onMove(ui.$.selection),

    onMovedWidgetsUpdate: async () => {
      let { movedWidgets, libraryId, images, pathsById, serviceName } = ui.$;
      let collectionIndex = getCollectionIndex(libraryId);
      let cfg = getLibraryConfig(collectionIndex);
      let stories = Object.values(await getStories(collectionIndex)).map(({ story }) => story?.scenes || []);
      let hasWidget = (/** @type {StoryScene} */ { widget }) => Object.hasOwn(movedWidgets, widget);
      let widgets = Object.values(movedWidgets);
      let currentPaths = new Map(Object.keys(images).map((path) => [images[path].cdnId, path]));
      let pictures = widgets.map((data) => currentPaths.get(findWidgetVideo(data, currentPaths)));
      let isAgreed = await ui.$.ask(getWidgetsQuestion({
        names: widgets.map((data) => getWidgetName(data, pathsById, getSrcFolder(cfg))),
        pictures: [...new Set(pictures)],
        storyCount: stories.filter((scenes) => scenes.some(hasWidget)).length,
        loseTimes: stories.flat().filter(hasWidget).some(({ widget, spots }) => {
          return !getSpotAxis(movedWidgets[widget]) && spots.some(({ positions }) => positions);
        }),
        areFilesOnSite: Boolean(cfg.imsUrlTemplate),
        serviceName,
      }));
      if (isAgreed) {
        send('UPDATE_WIDGETS');
      }
    },
  };
}

/**
 * @param {any} ui - `cit-ui`
 */
export function followMove(ui) {
  let shownKey = '';

  let updateService = () => {
    let { libraryId, images, selection, versionId } = ui.$;
    let video = images[selection[0]] && getShownVersion(images[selection[0]], versionId);
    let isKnown = isVideoId(libraryId) && Boolean(video?.cdnId);
    ui.set$({
      videoServiceName: isKnown ? getServiceOf(libraryId, video).name : ui.$.serviceName,
      videoPageUrl: isKnown ? getPageUrl(getLibraryConfig(libraryId), video) : '',
    });
  };

  /** Widgets are offered after the last video, not after each one */
  let updateWidgets = async () => {
    let { libraryId, images, tasks } = ui.$;
    let videoCfg = getLibraryConfig(libraryId);
    let isOther = (/** @type {CdnImageVersion} */ version) => isOnOtherService(videoCfg, version);
    let isMoving = () => Object.keys(images).some((path) => {
      return (isActive(tasks.get(path)) || images[path].state === 'processing') && [images[path], ...images[path].oldVersions || []].some(isOther);
    });
    let movedIds = isVideoId(libraryId) && !isMoving() ? [...getMovedVideos(images, videoCfg).keys()] : [];
    let key = movedIds.length ? [libraryId, ...movedIds].join() : '';
    if (key === shownKey) {
      return;
    }
    shownKey = key;
    let collectionIndex = getCollectionIndex(libraryId);
    let movedWidgets = key ? getMovedWidgets(await getWidgets(collectionIndex), images, videoCfg, getLibraryConfig(collectionIndex)) : {};
    if (key !== shownKey) {
      return;
    }
    let count = Object.keys(movedWidgets).length;
    let oldVersions = Object.values(images).flatMap((/** @type {CloudImageDescriptor} */ video) => video.oldVersions || []);
    ui.$.movedWidgets = movedWidgets;
    ui.$.movedWidgetsText = count ? `${getCountText(count, 'widget')} still ${count === 1 ? 'plays' : 'play'} the old videos on ${getOtherServiceNames(videoCfg, oldVersions.filter(({ cdnId }) => movedIds.includes(cdnId)))}.` : '';
  };

  let updateLine = () => {
    let { libraryId, serviceName, needsSignIn } = ui.$;
    let plan = isVideoId(libraryId) ? getPlan(ui) : null;
    let canMove = Boolean(plan?.movable.length);
    let text = plan ? getMoveText(plan, serviceName) : '';
    ui.set$({
      moveText: canMove && needsSignIn ? `${text} Connect ${serviceName} to move them.` : text,
      canMove: canMove && !needsSignIn,
    });
    updateWidgets();
  };

  ['selection', 'images', 'versionId', 'serviceName'].forEach((name) => {
    ui.sub(name, updateService);
  });

  ['images', 'tasks', 'needsSignIn'].forEach((name) => {
    ui.sub(name, updateLine);
  });

  WsClient.onUpdateIms(() => {
    shownKey = '';
    updateWidgets();
  });
}

export default getMoveState;
