/**
 * Finds widgets that need these CDN copies
 * @param {Record<string, WidgetFile>} widgets
 * @param {Map<string, string>} imagesById - images by the IDs of their CDN copies
 * @returns {{ images: Set<string>, widgets: WidgetData[] }}
 */
export function getWidgetUses(widgets, imagesById) {
  let images = new Set();
  let ids = [...imagesById.keys()];
  let usedIn = Object.values(widgets).flatMap(({ data }) => {
    if (!data) {
      return [];
    }
    let { cdnIdList, ...rest } = data;
    let listed = new Set(cdnIdList);
    // Covers, posters and lists of files have the ID inside a URL
    let text = JSON.stringify(rest);
    let found = ids.filter((id) => listed.has(id) || text.includes(id));
    found.forEach((id) => images.add(imagesById.get(id)));
    return found.length ? [
      data,
    ] : [];
  });
  return {
    images,
    widgets: usedIn,
  };
}

export default getWidgetUses;
