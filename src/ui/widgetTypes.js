/**
 * @typedef {Object} WidgetType
 * @property {string} name
 * @property {string} icon
 * @property {boolean} [hasImages] - is made of images of the collection
 */

/** @type {Record<string, WidgetType>} */
export const WIDGET_TYPES = {
  gallery: {
    name: 'Gallery',
    icon: 'gallery_thumbnail',
    hasImages: true,
  },
  diff: {
    name: 'Difference',
    icon: 'photo_library',
    hasImages: true,
  },
  pano: {
    name: 'Panorama',
    icon: 'panorama_photosphere',
    hasImages: true,
  },
  spinner: {
    name: 'Spinner',
    icon: 'motion_play',
    hasImages: true,
  },
  model: {
    name: '3D model',
    icon: '3d_rotation',
  },
  video: {
    name: 'Video',
    icon: 'movie',
  },
  audio: {
    name: 'Audio',
    icon: 'audio_file',
  },
  map: {
    name: 'Map',
    icon: 'map',
  },
};

/**
 * @param {string} [imsType]
 * @returns {WidgetType}
 */
export function getWidgetType(imsType = 'Unknown type') {
  return Object.hasOwn(WIDGET_TYPES, imsType) ? WIDGET_TYPES[imsType] : {
    name: imsType,
    icon: 'widgets',
  };
}

export default WIDGET_TYPES;
