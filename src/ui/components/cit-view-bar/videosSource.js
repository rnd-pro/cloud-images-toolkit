import { IMAGES_SOURCE } from './imagesSource.js';

/** @type {import('./cit-view-bar.js').BarSource} */
export const VIDEOS_SOURCE = {
  ...IMAGES_SOURCE,
  listTools: {
    ...IMAGES_SOURCE.listTools,
    sortNames: {
      name: 'Name',
      date: 'Upload date',
      duration: 'Duration',
    },
    sortFields: [
      'videoSortBy',
      'isVideoSortReversed',
    ],
  },
};

export default VIDEOS_SOURCE;
