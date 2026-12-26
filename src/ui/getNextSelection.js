/**
 * Selection after a click, as in file managers: a click selects one item, Cmd or Ctrl adds or removes it, Shift selects a range
 * @param {Object} options
 * @param {import('./getGridItems.js').GridItem[]} options.items
 * @param {string[]} options.selection - paths of the images
 * @param {number} options.index - clicked item
 * @param {number} options.anchorIndex - beginning of the range
 * @param {Pick<MouseEvent, 'shiftKey' | 'metaKey' | 'ctrlKey'>} options.keys
 * @returns {string[]}
 */
export function getNextSelection({ items, selection, index, anchorIndex, keys }) {
  let isAdding = keys.metaKey || keys.ctrlKey;
  let selected = new Set(isAdding ? selection : []);
  if (keys.shiftKey) {
    let range = items.slice(Math.min(anchorIndex, index), Math.max(anchorIndex, index) + 1);
    return [...selected.union(new Set(range.flatMap(({ content }) => content)))];
  }
  let content = new Set(items[index].content);
  return [...content.isSubsetOf(selected) ? selected.difference(content) : selected.union(content)];
}

export default getNextSelection;
