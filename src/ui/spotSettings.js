/** @typedef {import('./components/cit-setting-list/cit-setting-list.js').ListSetting} ListSetting */

/**
 * Methods of the widgets that a hotspot can call
 * @type {Record<string, Record<string, string>>}
 */
const ACTIONS = {
  gallery: {
    next: 'Next image',
    prev: 'Previous image',
    toggleAutoplay: 'Play or pause',
  },
  diff: {
    toggleAnimate: 'Play or pause',
    toggleMode: 'Slider or transparency',
    toggleOrientation: 'Turn the slider',
  },
  pano: {
    toggleAutoRotate: 'Turn by itself or stop',
  },
  spinner: {
    togglePlay: 'Play or pause',
  },
  model: {
    toggleAutoRotate: 'Turn by itself or stop',
    resetCamera: 'Back to the first view',
  },
  video: {
    togglePlay: 'Play or pause',
    toggleSound: 'Sound on or off',
    toggleCaptions: 'Subtitles on or off',
  },
  audio: {
    togglePlay: 'Play or pause',
    toggleMute: 'Sound on or off',
  },
  map: {
    onZoomIn: 'Zoom in',
    onZoomOut: 'Zoom out',
  },
};

const NOTHING = 'nothing';
const PAGE = 'page';
const OTHER = 'other';

/** Values of the list "Opens" that have a name after the prefix */
const SCENE = 'scene:';
const ACTION = 'action:';

/** @param {StorySpot} spot */
function getTarget({ scene, action, targetSrcData, url }) {
  if (scene) {
    return SCENE + scene;
  }
  if (action) {
    return ACTION + action;
  }
  if (targetSrcData) {
    return OTHER;
  }
  return url === undefined ? NOTHING : PAGE;
}

/**
 * @param {string} value - of the list "Opens"
 * @returns {Partial<StorySpot>}
 */
function getTargetChanges(value) {
  return value === OTHER ? {} : {
    targetSrcData: undefined,
    targetHotspotsData: undefined,
    scene: value.startsWith(SCENE) ? value.slice(SCENE.length) : undefined,
    action: value.startsWith(ACTION) ? value.slice(ACTION.length) : undefined,
    url: value === PAGE ? '' : undefined,
  };
}

/**
 * @param {StorySpot} spot
 * @param {Object} options
 * @param {StoryScene[]} options.scenes - scenes that it can open
 * @param {string} options.imsType - type of the widget that has the hotspot
 * @returns {ListSetting[]}
 */
export function getSpotSettings(spot, { scenes, imsType }) {
  let target = getTarget(spot);
  let actions = {
    ...ACTIONS[imsType],
    ...spot.action && {
      [spot.action]: ACTIONS[imsType]?.[spot.action] || spot.action,
    },
  };
  /** @type {ListSetting[]} */
  let settings = [
    {
      id: 'label',
      name: 'Text',
      control: 'text',
      value: spot.label,
    },
    {
      id: 'target',
      name: 'Opens',
      control: 'select',
      isWide: true,
      options: {
        [NOTHING]: 'Nothing',
        ...Object.fromEntries(scenes.map(({ id, name }) => [SCENE + id, name])),
        [PAGE]: 'Web page',
        ...Object.fromEntries(Object.entries(actions).map(([action, name]) => [ACTION + action, name])),
        ...target === OTHER && {
          [OTHER]: spot.targetSrcData,
        },
      },
      value: target,
    },
  ];
  if (target === PAGE) {
    settings.push({
      id: 'url',
      name: 'Page address',
      control: 'text',
      placeholder: 'https://',
      value: spot.url,
    });
  }
  return [
    ...settings,
    {
      id: 'color',
      name: 'Color',
      control: 'swatches',
      value: spot.color,
    },
  ];
}

/**
 * @param {string} id - of the setting
 * @param {any} value
 * @returns {Partial<StorySpot>}
 */
export function getSpotChanges(id, value) {
  if (id === 'target') {
    return getTargetChanges(value);
  }
  return {
    [id]: id === 'color' && !value ? undefined : value,
  };
}
