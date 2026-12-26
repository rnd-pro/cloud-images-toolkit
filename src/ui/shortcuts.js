/** @typedef {Record<string, (state: any) => void>} Shortcuts */

/** @type {Shortcuts} */
const GRID_KEYS = {
  Backspace: (state) => state.onFolderUp(),
  Enter: (state) => state.onSelectionOpen(),
  ' ': (state) => state.onSelectionOpen(),
};

/** @type {Shortcuts} */
const VIEWER_KEYS = {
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
};

/** @type {Shortcuts} */
const LIST_KEYS = {
  Enter: (state) => state.onSelectionOpen(),
  ' ': (state) => state.onSelectionOpen(),
};

/** @type {Shortcuts} */
const EDITOR_KEYS = {
  Escape: (state) => state.onWidgetClose(),
  Delete: (state) => state.onWidgetImagesRemove(),
  Backspace: (state) => state.onWidgetImagesRemove(),
};

const FIELDS = 'input, textarea, select, [contenteditable="true"]';

/** They have their own undo and use all keys */
const TEXT_FIELDS = 'input:not([type="range"], [type="checkbox"], [type="color"]), textarea, [contenteditable="true"]';

/** Sliders, switches and lists do not use these keys */
const FREE_KEYS = [
  'Escape',
  'Delete',
  'Backspace',
];

/** Enter and Space press them */
const CONTROLS = 'button, summary, a';

/**
 * @param {any} state
 * @returns {Shortcuts} keys of the current view
 */
function getViewKeys(state) {
  if (state.isWidgetShown) {
    return EDITOR_KEYS;
  }
  let views = {
    images: state.openedId ? VIEWER_KEYS : GRID_KEYS,
    ims: LIST_KEYS,
  };
  return views[state['APP/uiCtx']] || {};
}

/**
 * @param {KeyboardEvent} e
 * @param {any} state - state of `cit-ui`
 */
function onKey(e, state) {
  let isPopupOpen = state['APP/collectionProfilesActive'] || document.querySelector(':popover-open, dialog[open]');
  if (isPopupOpen) {
    return;
  }
  let hasCommand = e.ctrlKey || e.metaKey;
  if (state.isWidgetShown && hasCommand && e.key === 's') {
    e.preventDefault();
    state.onWidgetSave();
    return;
  }

  let target = /** @type {HTMLElement} */ (e.target);
  let isTyping = target.closest(TEXT_FIELDS);
  let isUndo = hasCommand && e.key.toLowerCase() === 'z' && !isTyping;
  if (state.isWidgetShown && isUndo) {
    e.preventDefault();
    if (e.shiftKey) {
      state.onWidgetRedo();
    } else {
      state.onWidgetUndo();
    }
    return;
  }

  let isPressing = (e.key === 'Enter' || e.key === ' ') && target.closest(CONTROLS);
  let isFieldKey = isTyping || target.closest(FIELDS) && !FREE_KEYS.includes(e.key);
  if (isFieldKey || isPressing) {
    return;
  }

  if (e.key === 'a' && hasCommand) {
    e.preventDefault();
    if (!state.isItemOpen) {
      state.selectAll();
    }
    return;
  }
  if (hasCommand || e.altKey) {
    return;
  }

  /** @type {Shortcuts} */
  let keys = {
    Escape: () => state.deselectAll(),
    ...getViewKeys(state),
  };
  if (Object.hasOwn(keys, e.key)) {
    e.preventDefault();
    keys[e.key](state);
  }
}

/** @param {any} state - state of `cit-ui` */
export function initShortcuts(state) {
  window.addEventListener('keydown', (e) => onKey(e, state));
}

export default initShortcuts;
