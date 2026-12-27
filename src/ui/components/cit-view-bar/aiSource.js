import { formatSize } from '../../getFacts.js';

/** @type {import('./cit-view-bar.js').BarSource} */
export const AI_SOURCE = {
  pathFields: [
    'openedId',
    'aiItems',
  ],
  getPath: ($) => {
    let item = $['^aiItems'][$['^openedId']];
    return [
      {
        name: 'AI Tools',
        path: 'ai',
      },
      ...item ? [
        {
          name: item.picture.savedAs?.split('/').pop() || formatSize(item.picture),
          path: '',
        },
      ] : [],
    ];
  },
  getUpTitle: () => 'Back to the results',
  onPathClick: ($) => $['^openedId'] && $['^onImageClose'](),
  onUp: ($) => $['^onImageClose'](),

  listTools: {
    queryName: 'aiQuery',
  },
};

export default AI_SOURCE;
