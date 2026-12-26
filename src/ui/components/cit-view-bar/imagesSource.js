import { countTags } from '../../../iso/countTags.js';
import { findImages } from '../../../iso/findImages.js';
import { compareBySubNumber } from '../../../iso/sortBySubNumber.js';

/** Tags are never empty, so this value can not be one of them */
const WITHOUT_DESCRIPTION = '';

/** @type {import('./cit-view-bar.js').BarSource} */
export const IMAGES_SOURCE = {
  pathFields: [
    'folderTree',
    'folder',
    'openedId',
    'isEditing',
    'editStatus',
  ],
  getPath: ($) => {
    let root = $['^folderTree'];
    let openedId = $['^openedId'];
    if (!root) {
      return [];
    }
    let { path } = root;
    let names = (openedId || $['^folder']).slice(path.length).split('/').filter(Boolean);
    return [
      {
        name: root.name,
        path,
      },
      ...names.map((name, index) => {
        path += `${name}/`;
        return {
          name,
          path: openedId && index === names.length - 1 ? '' : path,
        };
      }),
    ];
  },
  getStatus: ($) => $['^isEditing'] ? $['^editStatus'] : '',
  getUpTitle: ($) => $['^openedId'] ? 'Back to the folder' : 'Parent folder',
  onPathClick: ($, path) => $['^onFolderOpen'](path),
  onUp: ($) => $['^onFolderUp'](),

  listTools: {
    queryName: 'query',
    sortNames: {
      name: 'Name',
      date: 'Upload date',
      size: 'Size in pixels',
    },
    sortFields: [
      'sortBy',
      'isSortReversed',
    ],
    filter: {
      fields: [
        'folder',
        'images',
        'filterTags',
        'withoutDescription',
      ],
      getItems: ($) => {
        let images = $['^images'];
        let selectedTags = $['^filterTags'];
        let folderImages = findImages(images, {
          folder: $['^folder'],
        }).map((imgPath) => images[imgPath]);
        /** @type {Map<string, number>} */
        let tags = new Map([...selectedTags.map((tag) => /** @type {const} */ ([tag, 0])), ...countTags(folderImages)]);
        return [
          {
            value: WITHOUT_DESCRIPTION,
            name: 'Without description',
            mark: $['^withoutDescription'] ? 'check' : '',
            hint: folderImages.filter(({ alt }) => !alt).length,
            hasLine: false,
          },
          ...[...tags].sort(([a], [b]) => compareBySubNumber(a, b)).map(([tag, count], index) => ({
            value: tag,
            name: tag,
            mark: selectedTags.includes(tag) ? 'check' : '',
            hint: count,
            hasLine: !index,
          })),
        ];
      },
      onSelect: ($, value) => {
        if (value === WITHOUT_DESCRIPTION) {
          $['^withoutDescription'] = !$['^withoutDescription'];
          return;
        }
        let tags = $['^filterTags'];
        $['^filterTags'] = tags.includes(value) ? tags.filter((tag) => tag !== value) : [...tags, value];
      },
    },
  },
};

export default IMAGES_SOURCE;
