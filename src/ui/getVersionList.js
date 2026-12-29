import { formatDate, formatSize } from './getFacts.js';

let timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeStyle: 'short',
});

/**
 * @param {CloudImageDescriptor} image
 * @returns {{ cdnId: string, service?: string, date: string, size: string, isCurrent: boolean }[]} the newest are first
 */
export function getVersionList(image) {
  let versions = [image, ...image.oldVersions || []];
  let dates = versions.map(({ uploadDate }) => formatDate(uploadDate));
  return versions.map(({ cdnId, service, uploadDate, width, height }, index) => ({
    cdnId,
    service,
    uploadDate,
    // The time is needed only for several versions of one day
    date: dates.filter((date) => date === dates[index]).length > 1 ? `${dates[index]}, ${timeFormat.format(new Date(uploadDate))}` : dates[index],
    size: formatSize({
      width,
      height,
    }),
    isCurrent: !index,
  })).sort((a, b) => (Date.parse(b.uploadDate) || 0) - (Date.parse(a.uploadDate) || 0));
}

export default getVersionList;
