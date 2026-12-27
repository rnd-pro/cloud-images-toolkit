import { VERSION } from 'immersive-media-spots/lib/version.js';
import { createWidgetData } from '../iso/createWidgetData.js';
import { getImageCount } from '../iso/widgetImageList.js';
import { WIDGET_TYPES } from './widgetTypes.js';

/**
 * @typedef {Object} WidgetSetting
 * @property {string} id - name of the field in the widget data
 * @property {string} name
 * @property {import('./components/cit-setting-control/cit-setting-control.js').ControlSetting['control']} control
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [step]
 * @property {string} [unit]
 * @property {Record<string, string>} [options] - names by values
 * @property {any} [value]
 * @property {(data: WidgetData) => any} [read] - if the value is not just a field
 * @property {(data: WidgetData, value: any) => Partial<WidgetData>} [write]
 * @property {boolean} [isForFiles] - has no effect on videos of a service
 */

/** @type {WidgetSetting} */
const COVER = {
  id: 'coverUrl',
  name: 'Cover URL',
  control: 'text',
};

/** @type {WidgetSetting} */
const START_POSITION = {
  id: 'startPosition',
  name: 'Start position',
  control: 'range',
  min: 0,
  max: 100,
  step: 1,
  unit: '%',
};

/** @type {(name: string, max: number) => WidgetSetting} */
let createViewAngle = (name, max) => ({
  id: 'fov',
  name,
  control: 'range',
  min: 10,
  max,
  step: 1,
  unit: '°',
});

/** @type {(id: string, name: string) => WidgetSetting} */
let createSwitch = (id, name) => ({
  id,
  name,
  control: 'switch',
});

const AUTOPLAY = createSwitch('autoplay', 'Play on load');

/** Links have the ID after one of these parts */
const YOUTUBE_LINK = /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]+)/;

const AUTO_ROTATION = createSwitch('autoplay', 'Turn by itself');

/** @type {(id: string, name: string) => WidgetSetting} */
let createColor = (id, name) => ({
  id,
  name,
  control: 'color',
});

/** @type {(name: string) => WidgetSetting} */
let createFileList = (name) => ({
  id: 'srcList',
  name,
  control: 'lines',
});

/** @type {(id: string, name: string) => WidgetSetting} */
let createZoom = (id, name) => ({
  id,
  name,
  control: 'range',
  min: 1,
  max: 20,
  step: 1,
});

/** @type {(index: number, name: string) => WidgetSetting} */
let createCoordinate = (index, name) => ({
  id: `center-${index}`,
  name,
  control: 'number',
  read: ({ center }) => center?.[index] ?? 0,
  write: ({ center }, value) => ({
    center: [0, 1].map((i) => i === index ? value : center?.[i] ?? 0),
  }),
});

/** @type {Record<string, WidgetSetting[]>} */
const TYPE_SETTINGS = {
  gallery: [
    {
      id: 'autoplayInterval',
      name: 'Slide time',
      control: 'range',
      min: 1000,
      max: 10000,
      step: 500,
      unit: 'ms',
    },
    {
      id: 'transitionDuration',
      name: 'Transition',
      control: 'range',
      min: 100,
      max: 2000,
      step: 100,
      unit: 'ms',
    },
    createSwitch('loop', 'Repeat from the start'),
  ],
  diff: [
    {
      id: 'mode',
      name: 'Compare with',
      control: 'select',
      options: {
        slider: 'Slider',
        onion: 'Transparency',
      },
    },
    {
      id: 'orientation',
      name: 'Slider direction',
      control: 'select',
      options: {
        horizontal: 'Horizontal',
        vertical: 'Vertical',
      },
    },
    START_POSITION,
    {
      id: 'animateSpeed',
      name: 'Animation time',
      control: 'range',
      min: 500,
      max: 10000,
      step: 500,
      unit: 'ms',
    },
  ],
  pano: [
    START_POSITION,
    createViewAngle('Angle of view', 120),
    AUTO_ROTATION,
  ],
  spinner: [
    {
      id: 'startFrame',
      name: 'First frame',
      control: 'range',
      min: 1,
      step: 1,
    },
    {
      id: 'speed',
      name: 'Frame time',
      control: 'range',
      min: 10,
      max: 200,
      step: 5,
      unit: 'ms',
    },
    AUTOPLAY,
    createSwitch('isCycled', 'Turn without end'),
    createSwitch('invertDirection', 'Turn the other way'),
    createSwitch('motionBlur', 'Motion blur'),
    createSwitch('multiplePlay', 'Play together with other spinners'),
    createSwitch('showCover', 'Show the cover first'),
    COVER,
  ],
  model: [
    createFileList('Model URL, GLB or glTF'),
    AUTO_ROTATION,
    createViewAngle('Angle of view', 100),
    createColor('bgColor', 'Background'),
    {
      id: 'envMapUrl',
      name: 'URL of a panorama for reflections',
      control: 'text',
    },
    {
      id: 'envMapIntensity',
      name: 'Reflections',
      control: 'range',
      min: 0,
      max: 3,
      step: 0.1,
    },
  ],
  video: [
    {
      id: 'youtubeId',
      name: 'YouTube video, link or ID',
      control: 'text',
      write: (data, value) => ({
        youtubeId: value.match(YOUTUBE_LINK)?.[1] || value.trim(),
      }),
    },
    {
      id: 'sources',
      name: 'Video URLs, one per line',
      control: 'lines',
      isForFiles: true,
      read: ({ sources }) => (sources || []).map(({ src }) => src),
      write: ({ sources }, urls) => ({
        sources: urls.map((src) => sources?.find((source) => source.src === src) || {
          src,
        }),
      }),
    },
    {
      id: 'hlsSrc',
      name: 'HLS stream URL',
      control: 'text',
      isForFiles: true,
    },
    {
      ...createSwitch('hlsSubtitles', 'Subtitles of the HLS stream'),
      isForFiles: true,
    },
    COVER,
    createSwitch('showCover', 'Show the cover first'),
    {
      ...AUTOPLAY,
      isForFiles: true,
    },
  ],
  audio: [
    createFileList('Sound URL'),
    COVER,
    createColor('waveformColor', 'Waveform'),
    createColor('progressColor', 'Played part'),
    AUTOPLAY,
    createSwitch('loop', 'Repeat from the start'),
  ],
  map: [
    createCoordinate(0, 'Latitude'),
    createCoordinate(1, 'Longitude'),
    createZoom('zoom', 'Zoom'),
    createZoom('minZoom', 'Smallest zoom'),
    createZoom('maxZoom', 'Largest zoom'),
    {
      id: 'tileUrl',
      name: 'URL of map tiles',
      control: 'text',
    },
  ],
};

/** @type {WidgetSetting[]} */
const COMMON_SETTINGS = [
  {
    ...createSwitch('hideUi', 'Hide the toolbar'),
    isForFiles: true,
  },
  createSwitch('dispatchEvents', 'Send events to the page'),
];

/**
 * @param {string} imsType
 * @returns {Record<string, any>} values for fields that are not in the data
 */
function getDefaults(imsType) {
  return Object.hasOwn(WIDGET_TYPES, imsType) ? createWidgetData(imsType, {
    variants: [],
  }, []) : {};
}

/**
 * @param {WidgetData} data
 * @returns {(WidgetSetting & { value: any })[]}
 */
export function getWidgetSettings(data) {
  let defaults = getDefaults(data.imsType);
  let version = data.version || '';
  /** @type {WidgetSetting} */
  let versionSetting = {
    id: 'version',
    name: 'IMS version',
    control: 'select',
    options: Object.fromEntries([version, VERSION].map((value) => [value, value || 'Latest'])),
  };
  let settings = [...TYPE_SETTINGS[data.imsType] || [], ...COMMON_SETTINGS, versionSetting];
  return settings.filter(({ isForFiles }) => !isForFiles || !data.youtubeId).map((setting) => ({
    ...setting,
    ...setting.id === 'startFrame' && {
      max: Math.max(1, getImageCount(data)),
    },
    value: setting.read ? setting.read(data) : data[setting.id] ?? defaults[setting.id] ?? '',
  }));
}

/**
 * @param {WidgetData} data
 * @param {string} id
 * @param {any} value
 * @returns {WidgetData}
 */
export function withSetting(data, id, value) {
  let setting = getWidgetSettings(data).find((item) => item.id === id);
  return {
    ...data,
    ...setting.write ? setting.write(data, value) : {
      [id]: value,
    },
  };
}
