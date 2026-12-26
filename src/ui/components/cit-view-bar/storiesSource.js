import { getScene } from '../../../iso/editStory.js';

/** @type {import('./cit-view-bar.js').BarSource} */
export const STORIES_SOURCE = {
  pathFields: [
    'isStoryOpen',
    'story',
    'sceneId',
    'storyStatus',
  ],
  getPath: ($) => {
    /** @type {Story} */
    let story = $['^isStoryOpen'] ? $['^story'] : null;
    let scene = story && getScene(story, $['^sceneId']);
    return [
      {
        name: 'Stories',
        path: 'stories',
      },
      ...story ? [
        {
          name: story.name,
          path: '',
        },
      ] : [],
      ...scene ? [
        {
          name: scene.name,
          path: '',
        },
      ] : [],
    ];
  },
  getStatus: ($) => $['^isStoryOpen'] ? $['^storyStatus'] : '',
  getUpTitle: () => 'Back to the list',
  onPathClick: ($) => $['^isStoryOpen'] && $['^onStoryClose'](),
  onUp: ($) => $['^onStoryClose'](),
  hasTestRun: true,

  listTools: {
    queryName: 'storyQuery',
    sortNames: {
      date: 'Date',
      name: 'Name',
    },
    sortFields: [
      'storySortBy',
      'isStorySortReversed',
    ],
  },
};

export default STORIES_SOURCE;
