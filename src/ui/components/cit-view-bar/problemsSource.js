import { getPlural } from '../../../iso/getCountText.js';
import { getItemName } from '../../library.js';

const LIST_PATH = 'problems';

/** @param {any} $ */
let getItemsName = ($) => getPlural(getItemName($['^libraryId']));

/** @type {import('./cit-view-bar.js').BarSource} */
export const PROBLEMS_SOURCE = {
  pathFields: [
    'libraryId',
    'openedId',
    'checkTime',
    'isEditing',
    'editStatus',
  ],
  getPath: ($) => {
    let openedId = $['^openedId'];
    let itemsName = getItemsName($);
    return [
      {
        name: `${itemsName[0].toUpperCase()}${itemsName.slice(1)}`,
        path: itemsName,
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
  getStatus: ($) => {
    if ($['^openedId']) {
      return $['^isEditing'] ? $['^editStatus'] : '';
    }
    return $['^checkTime'] && `Checked at ${$['^checkTime']}`;
  },
  getUpTitle: ($) => $['^openedId'] ? 'Back to the problems' : `Back to the ${getItemsName($)}`,
  onPathClick: ($, path) => path === LIST_PATH ? $['^onImageClose']() : $['^onProblemsClose'](),
  onUp: ($) => $['^onFolderUp'](),
};

export default PROBLEMS_SOURCE;
