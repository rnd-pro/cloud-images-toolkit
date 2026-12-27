import { getAiGroups } from '../../aiItems.js';
import { getGridItems } from '../../getGridItems.js';
import { withNewImages } from '../../newImages.js';
import { getLibraryConfig } from '../../library.js';
import { getVideoItems } from '../../getVideoItems.js';
import { getStoryItems } from '../../storyItems.js';
import { getWidgetItems } from '../../widgetItems.js';

/**
 * @typedef {Object} ListView
 * @property {import('../../getGridItems.js').GridItem[]} gridItems
 * @property {string} name - of one item
 * @property {boolean} isFiltered
 * @property {string} emptyIcon
 * @property {string} emptyText
 * @property {import('../../aiItems.js').AiGroup[]} [aiGroups]
 */

/**
 * Lists of the views, they have the state of `cit-ui`
 * @type {Record<string, (state: any, srcFolder: string) => ListView>}
 */
export const LIST_VIEWS = {
  images: ({ images, tasks, folder, query, filterTags, withoutDescription, sortBy, isSortReversed }, srcFolder) => {
    let isFiltered = Boolean(query || filterTags.length || withoutDescription);
    return {
      gridItems: getGridItems(withNewImages(images, tasks), {
        srcFolder,
        folder,
        query,
        tags: filterTags,
        withoutDescription,
        sortBy,
        isSortReversed,
      }),
      name: 'image',
      isFiltered,
      emptyIcon: 'photo_library',
      emptyText: isFiltered ? folder : `Drop images here, press Upload, or put files into ${folder}`,
    };
  },
  video: ({ images, tasks, folder, query, filterTags, withoutDescription, videoSortBy, isVideoSortReversed, account, needsSignIn, libraryId }, srcFolder) => {
    let isFiltered = Boolean(query || filterTags.length || withoutDescription);
    let addText = needsSignIn ? account.error || `Videos from ${srcFolder} are uploaded after the sign-in` : `Drop videos here, press Upload, or put files into ${folder}`;
    return {
      gridItems: getVideoItems(withNewImages(images, tasks), {
        srcFolder,
        folder,
        query,
        tags: filterTags,
        withoutDescription,
        sortBy: videoSortBy,
        isSortReversed: isVideoSortReversed,
      }, getLibraryConfig(libraryId)),
      name: 'video',
      isFiltered,
      emptyIcon: 'movie',
      emptyText: isFiltered ? folder : addText,
    };
  },
  ims: ({ widgets, pathsById, widgetQuery, widgetTypes, widgetSortBy, isWidgetSortReversed }, srcFolder) => {
    let isFiltered = Boolean(widgetQuery || widgetTypes.length);
    return {
      gridItems: getWidgetItems(widgets, {
        pathsById,
        srcFolder,
        query: widgetQuery,
        types: widgetTypes,
        sortBy: widgetSortBy,
        isSortReversed: isWidgetSortReversed,
      }),
      name: 'widget',
      isFiltered,
      emptyIcon: 'animated_images',
      emptyText: isFiltered ? '' : 'Press New widget, or select images and choose a type in Create widget',
    };
  },
  stories: ({ stories, widgets, pathsById, storyQuery, storySortBy, isStorySortReversed }) => ({
    gridItems: getStoryItems(stories, {
      widgets,
      pathsById,
      query: storyQuery,
      sortBy: storySortBy,
      isSortReversed: isStorySortReversed,
    }),
    name: 'story',
    isFiltered: Boolean(storyQuery),
    emptyIcon: 'auto_stories',
    emptyText: storyQuery ? '' : 'Press New story, or select widgets and press Create story',
  }),
  ai: ({ aiData, aiQuery, isInCollection }) => {
    let aiGroups = getAiGroups(aiData?.requests || [], aiQuery, isInCollection);
    return {
      gridItems: aiGroups.flatMap(({ gridItems }) => gridItems),
      aiGroups,
      name: 'picture',
      isFiltered: Boolean(aiQuery),
      emptyIcon: 'robot',
      emptyText: aiQuery ? '' : 'Describe a picture at the right and press Generate',
    };
  },
};

export default LIST_VIEWS;
