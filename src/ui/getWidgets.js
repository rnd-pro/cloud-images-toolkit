/**
 * @param {number} collectionIndex
 * @returns {Promise<Record<string, WidgetFile>>}
 */
export async function getWidgets(collectionIndex) {
  let response = await window.fetch(`./ims-files/${collectionIndex}.json`);
  return response.ok ? await response.json() : {};
}

export default getWidgets;
