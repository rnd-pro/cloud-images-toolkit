import { getGridItems } from './getGridItems.js';
import { getOtherServiceName } from './videoMove.js';

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} videos - new videos have no `cdnId`
 * @param {Parameters<typeof getGridItems>[1]} options
 * @param {Partial<CITConfig>} videoCfg
 * @returns {import('./getGridItems.js').GridItem[]}
 */
export function getVideoItems(videos, options, videoCfg) {
  return getGridItems(videos, options).map((item) => item.isFolder ? item : {
    ...item,
    video: videos[item.id],
    otherService: getOtherServiceName(videoCfg, videos[item.id].cdnId),
  });
}

export default getVideoItems;
