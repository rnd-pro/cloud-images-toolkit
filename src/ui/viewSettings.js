const STORAGE_KEY = 'cit-view';

const DEFAULTS = {
  /** @type {import('./getGridItems.js').SortType} */
  sortBy: 'name',
  isSortReversed: false,
  /** @type {import('./getGridItems.js').SortType} */
  videoSortBy: 'name',
  isVideoSortReversed: false,
  /** @type {import('./widgetItems.js').WidgetSortType} */
  widgetSortBy: 'date',
  isWidgetSortReversed: false,
  /** @type {import('./storyItems.js').StorySortType} */
  storySortBy: 'date',
  isStorySortReversed: false,
  /** Embed code for `ims-viewer`, which loads the widget by its type */
  isCommonViewer: true,
  isVideoMuted: false,
  areSubtitlesShown: true,
  /** The first one is shown if a video does not have it */
  subtitleLanguage: '',
  /** The last request to the AI service */
  aiSettings: {
    service: '',
    aspectRatio: '',
    size: '',
    quality: '',
    count: 1,
    isTransparent: false,
  },
  tileSize: 140,
  /** Background of the previews: dark, grey, checker or light */
  ground: 'dark',
  isTreeFolded: false,
  areScenesFolded: false,
  /** Blocks of the panel at the right */
  foldedBlocks: ['widget', 'widget-image'],
};

export const VIEW_SETTINGS = Object.keys(DEFAULTS);

/** @returns {typeof DEFAULTS} */
export function readViewSettings() {
  let saved = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    // Damaged settings are replaced at the next change
  }
  return {
    ...DEFAULTS,
    ...saved,
  };
}

/** @param {Record<string, unknown>} state */
export function saveViewSettings(state) {
  let settings = Object.fromEntries(VIEW_SETTINGS.map((name) => [name, state[name]]));
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
