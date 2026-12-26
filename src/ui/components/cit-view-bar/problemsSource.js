const LIST_PATH = 'problems';

/** @type {import('./cit-view-bar.js').BarSource} */
export const PROBLEMS_SOURCE = {
  pathFields: [
    'openedId',
    'checkTime',
  ],
  getPath: ($) => {
    let openedId = $['^openedId'];
    return [
      {
        name: 'Images',
        path: 'images',
      },
      {
        name: 'Problems',
        path: openedId && LIST_PATH,
      },
      ...openedId ? [
        {
          name: openedId.split('/').pop(),
          path: '',
        },
      ] : [],
    ];
  },
  getStatus: ($) => $['^checkTime'] && !$['^openedId'] ? `Checked at ${$['^checkTime']}` : '',
  getUpTitle: ($) => $['^openedId'] ? 'Back to the problems' : 'Back to the images',
  onPathClick: ($, path) => path === LIST_PATH ? $['^onImageClose']() : $['^onProblemsClose'](),
  onUp: ($) => $['^onFolderUp'](),
};

export default PROBLEMS_SOURCE;
