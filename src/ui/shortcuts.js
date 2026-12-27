/**
 * Actions by the names of the keys, `Mod+` is Cmd or Ctrl. `Shift+` is only for a second action of the same key
 * @typedef {Record<string, (state: any) => void>} Shortcuts
 */

/** @type {Shortcuts} */
const COMMON_KEYS = {
  Escape: (state) => state.deselectAll(),
  'Mod+a': (state) => {
    if (!state.isItemOpen) {
      state.selectAll();
    }
  },
  '?': (state) => state.onShortcutsOpen(),
};

/** @type {Shortcuts} */
const EDITS_KEYS = {
  'Mod+c': (state) => state.onEditsCopy(),
  'Mod+v': (state) => state.onEditsPaste(),
};

/** @type {Shortcuts} */
const LIST_KEYS = {
  Enter: (state) => state.onSelectionOpen(),
  ' ': (state) => state.onSelectionOpen(),
};

/** @type {Shortcuts} */
const FOLDER_KEYS = {
  ...LIST_KEYS,
  Backspace: (state) => state.onFolderUp(),
};

/** @type {Shortcuts} */
const GRID_KEYS = {
  ...FOLDER_KEYS,
  ...EDITS_KEYS,
};

/** @type {Shortcuts} */
const ZOOM_KEYS = {
  '+': (state) => state.onZoomIn(),
  '=': (state) => state.onZoomIn(),
  '-': (state) => state.onZoomOut(),
  0: (state) => state.onZoomToFit(),
  1: (state) => state.onZoomToActualSize(),
};

/** @type {Shortcuts} */
const PICTURE_KEYS = {
  ...ZOOM_KEYS,
  Escape: (state) => {
    if (state.versionId) {
      state.versionId = '';
    } else {
      state.onImageClose();
    }
  },
  Backspace: (state) => state.onImageClose(),
  ArrowLeft: (state) => state.onImageStep(-1),
  ArrowRight: (state) => state.onImageStep(1),
  ' ': (state) => state.onPlay(),
};

/** @type {Shortcuts} */
const VIEWER_KEYS = {
  ...PICTURE_KEYS,
  ...EDITS_KEYS,
  c: (state) => state.onEditToolClick('crop'),
  l: (state) => state.onEditToolClick('light'),
  w: (state) => state.onEditToolClick('mark'),
};

/** @type {Shortcuts} */
const IMAGE_EDITOR_KEYS = {
  ...ZOOM_KEYS,
  ...EDITS_KEYS,
  Escape: (state) => {
    if (state.isComparing && state.editTool !== 'crop') {
      state.onCompareClick();
    } else if (state.editTool) {
      state.onEditToolClose();
    } else {
      VIEWER_KEYS.Escape(state);
    }
  },
  Enter: (state) => state.onEditToolClose(),
  c: VIEWER_KEYS.c,
  l: VIEWER_KEYS.l,
  w: VIEWER_KEYS.w,
  o: (state) => state.onCompareClick(),
};

/** @type {Shortcuts} */
const VIDEO_KEYS = {
  ...ZOOM_KEYS,
  Escape: VIEWER_KEYS.Escape,
  Backspace: VIEWER_KEYS.Backspace,
  ArrowLeft: (state) => state.onVideoStep(-1),
  ArrowRight: (state) => state.onVideoStep(1),
  'Shift+ArrowLeft': (state) => state.onVideoStep(-1, true),
  'Shift+ArrowRight': (state) => state.onVideoStep(1, true),
  ' ': (state) => state.onVideoPlay(),
  m: (state) => state.onSoundToggle(),
  c: (state) => state.onSubtitlesToggle(),
};

/** @type {Shortcuts} */
const EDITOR_KEYS = {
  Escape: (state) => state.onWidgetClose(),
  Delete: (state) => state.onWidgetImagesRemove(),
  Backspace: (state) => state.onWidgetImagesRemove(),
};

/** @type {Shortcuts} */
const STORY_KEYS = {
  Escape: (state) => {
    if (state.isTestRun) {
      state.onTestRun();
    } else if (state.isAddingSpot) {
      state.isAddingSpot = false;
    } else if (state.spotId) {
      state.spotId = '';
    } else {
      state.onStoryClose();
    }
  },
  Delete: (state) => state.onStorySelectionRemove(),
  Backspace: (state) => state.onStorySelectionRemove(),
};

/** @type {Shortcuts} */
const MAP_KEYS = {
  ...STORY_KEYS,
  ...ZOOM_KEYS,
  Enter: (state) => state.onMapClose(),
};

const FIELDS = 'input, textarea, select, [contenteditable="true"]';

/** They have their own undo and use all keys */
const TEXT_FIELDS = 'input:not([type="range"], [type="checkbox"], [type="color"]), textarea, [contenteditable="true"]';

const SLIDER_KEYS = /^(Arrow|Home|End|Page)/;

/** Switches and lists do not use these keys */
const FREE_KEYS = [
  'Escape',
  'Delete',
  'Backspace',
];

/** Enter and Space press them */
const CONTROLS = 'button, summary, a';

/**
 * It keeps the focus after a click with the mouse, but the keys belong to the view then
 * @type {Element | null}
 */
let clickedControl = null;

/**
 * @param {any} state
 * @returns {Shortcuts} keys of the current view
 */
function getViewKeys(state) {
  let views = {
    images: state.isEditing ? IMAGE_EDITOR_KEYS : state.openedId ? VIEWER_KEYS : GRID_KEYS,
    ims: state.isWidgetShown ? EDITOR_KEYS : LIST_KEYS,
    stories: state.isMapShown ? MAP_KEYS : state.isStoryShown ? STORY_KEYS : LIST_KEYS,
    video: state.openedId ? VIDEO_KEYS : FOLDER_KEYS,
    ai: state.openedId ? PICTURE_KEYS : LIST_KEYS,
  };
  return views[state['APP/uiCtx']] || {};
}

/**
 * With a layout of another alphabet the place of the key is used
 * @param {KeyboardEvent} e
 */
let getKey = ({ key, code }) => /^[^\x00-\x7f]$/.test(key) && code.startsWith('Key') ? code.at(-1).toLowerCase() : key;

/** @param {KeyboardEvent} e */
function isFieldKey({ target, key }) {
  let field = /** @type {Element} */ (target).closest(FIELDS);
  if (!field || field.matches(TEXT_FIELDS)) {
    return Boolean(field);
  }
  return field.matches('[type="range"]') ? SLIDER_KEYS.test(key) : !FREE_KEYS.includes(key);
}

/**
 * @param {KeyboardEvent} e
 * @param {any} state
 * @param {Shortcuts} shortcuts
 */
export function runShortcut(e, state, shortcuts) {
  let target = /** @type {HTMLElement} */ (e.target);
  let control = target.closest(CONTROLS);
  let isPressing = (e.key === 'Enter' || e.key === ' ') && control && control !== clickedControl;
  if (isFieldKey(e) || isPressing || e.altKey) {
    return;
  }
  let key = e.ctrlKey || e.metaKey ? `Mod+${getKey(e).toLowerCase()}` : getKey(e);
  let name = [
    e.shiftKey && `Shift+${key}`,
    key,
  ].find((item) => item && Object.hasOwn(shortcuts, item));
  if (name) {
    e.preventDefault();
    shortcuts[name](state);
  }
}

/**
 * @param {any} state
 * @returns {{ save: () => void, undo: () => void, redo: () => void } | null} actions of the opened editor
 */
function getEditor(state) {
  if (state.isEditing) {
    return {
      save: state.onEditsSave,
      undo: state.onEditsUndo,
      redo: state.onEditsRedo,
    };
  }
  if (state.isWidgetShown) {
    return {
      save: state.onWidgetSave,
      undo: state.onWidgetUndo,
      redo: state.onWidgetRedo,
    };
  }
  return state.isStoryShown && !state.isTestRun ? {
    save: state.onStorySave,
    undo: state.onStoryUndo,
    redo: state.onStoryRedo,
  } : null;
}

/**
 * @param {KeyboardEvent} e
 * @param {any} state - state of `cit-ui`
 */
function onKey(e, state) {
  if (document.querySelector(':popover-open, dialog[open]')) {
    return;
  }
  let hasCommand = e.ctrlKey || e.metaKey;
  let editor = getEditor(state);
  if (editor && hasCommand && getKey(e) === 's') {
    e.preventDefault();
    editor.save();
    return;
  }

  if (hasCommand && getKey(e) === 'c' && String(document.getSelection())) {
    // The browser copies the selected text
    return;
  }

  let isTyping = /** @type {HTMLElement} */ (e.target).closest(TEXT_FIELDS);
  let isUndo = hasCommand && getKey(e).toLowerCase() === 'z' && !isTyping;
  if (editor && isUndo) {
    e.preventDefault();
    if (e.shiftKey) {
      editor.redo();
    } else {
      editor.undo();
    }
    return;
  }

  runShortcut(e, state, {
    ...COMMON_KEYS,
    ...getViewKeys(state),
  });
}

/** @param {any} state - state of `cit-ui` */
export function initShortcuts(state) {
  window.addEventListener('pointerdown', (e) => {
    clickedControl = /** @type {HTMLElement} */ (e.target).closest(CONTROLS);
  }, true);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      clickedControl = null;
    }
    onKey(e, state);
  });
}

export default initShortcuts;
