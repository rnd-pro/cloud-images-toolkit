import { ImsViewer } from 'immersive-media-spots/wgt/viewer/index.js';
import { NavGraph } from 'immersive-media-spots/wgt/viewer/NavGraph.js';
import { getDataUrl } from '../iso/getWidgetCode.js';
import { getSpotAxis } from '../iso/spotAxis.js';
import { createImsSpots } from '../iso/spotTimeline.js';
import { getWidgetUrlTemplate } from './getWidgetPage.js';

/**
 * A story as a visitor sees it, also when it is not saved yet
 * @param {Story} story
 * @param {Record<string, WidgetData>} widgets - by their hashes
 * @param {Object} [options]
 * @param {string} [options.startId] - the first scene without it
 * @param {(sceneId: string) => void} [options.onSceneOpen]
 * @returns {any} `ims-viewer`
 */
export function createStoryViewer({ scenes }, widgets, { startId = scenes[0].id, onSceneOpen } = {}) {
  // Scenes can have the same widget, so its address also has the scene
  let addresses = new Map(scenes.filter(({ widget }) => widgets[widget]).map(({ id, widget }) => [
    id,
    {
      targetSrcData: `${getDataUrl(widgets[widget])}#${id}`,
      targetHotspotsData: `scene:${id}`,
    },
  ]));
  let getSceneId = (/** @type {string} */ url) => [...addresses.keys()].find((id) => addresses.get(id).targetSrcData === url);
  let getHotspotsUrl = (/** @type {string} */ sceneId) => {
    let { widget, spots } = scenes.find(({ id }) => id === sceneId);
    let axis = getSpotAxis(widgets[widget]);
    return getDataUrl({
      imsType: 'hotspots',
      spots: spots.flatMap((spot) => createImsSpots(spot, axis).map((imsSpot) => ({
        ...imsSpot,
        ...addresses.get(spot.scene),
      }))),
    });
  };

  let getUrlTemplate = (/** @type {string} */ sceneId) => {
    return getWidgetUrlTemplate(widgets[scenes.find(({ id }) => id === sceneId).widget].version);
  };

  // Scenes can open each other in a circle, so the hotspots of a scene are made only when it is opened
  let navGraph = new NavGraph();
  let openNode = navGraph.open.bind(navGraph);
  navGraph.open = (srcData, hotspots) => {
    let node = openNode(srcData, hotspots);
    let sceneId = getSceneId(srcData);
    if (sceneId) {
      node.hotspots = getHotspotsUrl(sceneId);
    }
    return node;
  };

  /** @type {any} */
  let viewer = new ImsViewer();
  let { onHotspotNavigate } = viewer.init$;
  viewer.init$.navGraph = navGraph;
  viewer.init$.urlTpl = getUrlTemplate(startId);
  viewer.init$.onHotspotNavigate = (/** @type {{ targetSrcData: string }} */ spot) => onHotspotNavigate({
    ...spot,
    ...addresses.get(getSceneId(spot.targetSrcData)),
  });
  viewer.setAttribute('hotspots', addresses.get(startId).targetHotspotsData);
  viewer.setAttribute('src-data', addresses.get(startId).targetSrcData);
  viewer.sub('srcData', (/** @type {string} */ url) => {
    let sceneId = getSceneId(url);
    if (sceneId) {
      viewer.$.urlTpl = getUrlTemplate(sceneId);
      onSceneOpen?.(sceneId);
    }
  });
  return viewer;
}

export default createStoryViewer;
