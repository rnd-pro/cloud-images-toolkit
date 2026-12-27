import { getGridItems } from './getGridItems.js';

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} videos - new videos have no `cdnId`
 * @param {Parameters<typeof getGridItems>[1]} options
 * @returns {import('./getGridItems.js').GridItem[]}
 */
export function getVideoItems(videos, options) {
  return getGridItems(videos, options).map((item) => item.isFolder ? item : {
    ...item,
    video: videos[item.id],
  });
}

export default getVideoItems;
