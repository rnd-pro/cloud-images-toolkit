/** @type {Record<string, string>} */
const SEEK_METHODS = {
  spinner: 'goToFrame',
  gallery: 'goTo',
  diff: 'setShare',
  video: 'seek',
  audio: 'seek',
};

/**
 * Hotspots can not be placed on a cover or on a picture that moves
 * @type {Record<string, Partial<WidgetData>>}
 */
const EDITED_DATA = {
  spinner: {
    autoplay: false,
    showCover: false,
  },
  video: {
    autoplay: false,
    showCover: false,
  },
  audio: {
    autoplay: false,
  },
  pano: {
    autoplay: false,
  },
  model: {
    autoplay: false,
  },
};

/** Each widget has one of them or none */
const PAUSE_METHODS = [
  'pause',
  'stopAutoplay',
  'stopAnimate',
];

/**
 * @param {WidgetData} data
 * @returns {WidgetData}
 */
export let getEditedWidget = (data) => data.youtubeId ? data : {
  ...data,
  ...EDITED_DATA[data.imsType],
};

/**
 * @param {any} widget - element of a video or a sound
 * @returns {number} seconds, 0 when it is not known yet
 */
export function getDuration(widget) {
  let { duration } = widget.ref.video || {};
  if (duration) {
    return duration;
  }
  // The sound is not public, and its text has only whole seconds
  let text = widget.$.totalTime || '';
  let seconds = text.split(':').reduce((/** @type {number} */ sum, /** @type {string} */ part) => sum * 60 + Number(part), 0);
  return seconds && seconds + 1;
}

/** @param {any} widget */
export function pauseWidget(widget) {
  PAUSE_METHODS.forEach((name) => widget[name]?.());
  // Without it a paused spinner can not be turned by dragging
  widget.toggleAttribute('active', true);
}

/**
 * @param {any} widget
 * @param {number} value - of the timeline
 */
export function seekWidget(widget, value) {
  pauseWidget(widget);
  widget[SEEK_METHODS[widget.localName.replace('ims-', '')]](value);
}
