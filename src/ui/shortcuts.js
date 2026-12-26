/** @typedef {Record<string, (state: any) => void>} Shortcuts */

/** @type {Shortcuts} */
const GRID_KEYS = {
  Backspace: (state) => state.onFolderUp(),
  Enter: (state) => state.onSelectionOpen(),
  ' ': (state) => state.onSelectionOpen(),
};

/** @type {Shortcuts} */
const VIEWER_KEYS = {
  Escape: (state) => state.onImageClose(),
  Backspace: (state) => state.onImageClose(),
  ArrowLeft: (state) => state.onImageStep(-1),
  ArrowRight: (state) => state.onImageStep(1),
};

const FIELDS = 'input, textarea, [contenteditable="true"]';

/** Enter and Space press them */
const CONTROLS = 'button, summary, a';

/**
 * @param {KeyboardEvent} e
 * @param {any} state - state of `cit-ui`
 */
function onKey(e, state) {
  let target = /** @type {HTMLElement} */ (e.target);
  let isPressing = (e.key === 'Enter' || e.key === ' ') && target.closest(CONTROLS);
  if (target.closest(FIELDS) || isPressing) {
    return;
  }
  if (state.imsComposerActive || state['APP/collectionProfilesActive'] || document.querySelector(':popover-open, dialog[open]')) {
    return;
  }

  if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    if (!state.openedId) {
      state.selectAll();
    }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }

  /** @type {Shortcuts} */
  let keys = {
    Escape: () => state.deselectAll(),
    ...state['APP/uiCtx'] === 'images' && (state.openedId ? VIEWER_KEYS : GRID_KEYS),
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
