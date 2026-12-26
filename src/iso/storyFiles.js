import { getWidgetUrl } from './getWidgetCode.js';

/** Subfolder of the widget folder */
export const STORIES_FOLDER = 'stories';

/** Names, scenes and their order. Only CIT uses this file, the others are for `ims-viewer` */
export const STORY_FILE = 'story';

/** Copies of the first scene. The embed code has these names, so it stays the same when the scenes change */
export const START_FILE = 'start';
export const START_HOTSPOTS_FILE = 'start-hotspots';

export const COMMON_FILES = [
  STORY_FILE,
  START_FILE,
  START_HOTSPOTS_FILE,
];

/**
 * @param {string} name
 * @param {string[]} usedIds
 * @param {string} fallback - for a name without Latin letters and numbers
 * @returns {string} name of a file or a folder that is safe in URLs
 */
export function createId(name, usedIds, fallback) {
  let base = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || fallback;
  let id = base;
  for (let number = 2; usedIds.includes(id); number++) {
    id = `${base}-${number}`;
  }
  return id;
}

/**
 * @param {string} id - name of the story folder
 * @param {string} [imsUrlTemplate] - without it the files can be saved too, but not published
 * @returns {(fileName: string) => string}
 */
function getStoryUrls(id, imsUrlTemplate) {
  return (fileName) => getWidgetUrl(`${STORIES_FOLDER}/${id}/${fileName}`, imsUrlTemplate);
}

/**
 * @param {Story} story
 * @param {string} id - name of its folder
 * @param {Object} options
 * @param {string} [options.imsUrlTemplate]
 * @param {WidgetData} [options.startWidget] - data of the first scene
 * @returns {Record<string, any>} content of the files by their names
 */
export function createStoryFiles({ name, scenes }, id, { imsUrlTemplate, startWidget }) {
  let getStoryUrl = getStoryUrls(id, imsUrlTemplate);
  // The viewer knows an opened scene by its addresses, so links to the first one have the same as the embed code
  let targets = new Map(scenes.map((scene, index) => [
    scene.id,
    {
      targetSrcData: index ? getWidgetUrl(scene.widget, imsUrlTemplate) : getStoryUrl(START_FILE),
      targetHotspotsData: getStoryUrl(index ? scene.id : START_HOTSPOTS_FILE),
    },
  ]));
  let hotspots = Object.fromEntries(scenes.map(({ id: sceneId, spots }) => [
    sceneId,
    {
      imsType: 'hotspots',
      spots: spots.map((spot) => ({
        ...spot,
        ...targets.get(spot.scene),
      })),
    },
  ]));
  return {
    [STORY_FILE]: {
      name,
      scenes: scenes.map(({ spots, ...scene }) => scene),
    },
    // The saved copy still works when this widget is deleted
    ...startWidget && {
      [START_FILE]: startWidget,
    },
    [START_HOTSPOTS_FILE]: hotspots[scenes[0]?.id],
    ...hotspots,
  };
}

/**
 * @param {Record<string, any>} files
 * @returns {Story}
 */
export function readStory(files) {
  let { name, scenes } = files[STORY_FILE];
  let sceneIds = new Set(scenes.map(({ id }) => id));
  return {
    name,
    scenes: scenes.map((scene) => ({
      ...scene,
      spots: (files[scene.id]?.spots || []).map((spot) => {
        // The addresses are made again at each saving
        let { targetSrcData, targetHotspotsData, ...rest } = spot;
        return sceneIds.has(spot.scene) ? rest : spot;
      }),
    })),
  };
}

/**
 * @param {Record<string, any>} files
 * @param {Record<string, any>} savedFiles
 * @returns {boolean}
 */
export function areFilesSaved(files, savedFiles) {
  return Object.entries(files).every(([name, data]) => JSON.stringify(data) === JSON.stringify(savedFiles[name]));
}

/**
 * @param {string} id
 * @param {string} imsUrlTemplate
 * @returns {string}
 */
export function getStoryCode(id, imsUrlTemplate) {
  let getStoryUrl = getStoryUrls(id, imsUrlTemplate);
  return /*html*/ `<ims-viewer src-data="${getStoryUrl(START_FILE)}" hotspots="${getStoryUrl(START_HOTSPOTS_FILE)}"></ims-viewer>`;
}
