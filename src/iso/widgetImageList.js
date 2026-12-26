/**
 * @param {WidgetData} data
 * @returns {'cdnIdList' | 'srcList'} the list that the widget takes its images from
 */
export function getImageListName({ cdnIdList, srcList }) {
  return !cdnIdList?.length && srcList?.length ? 'srcList' : 'cdnIdList';
}

/** @param {WidgetData} data */
export let getImageCount = (data) => data[getImageListName(data)]?.length || 0;
