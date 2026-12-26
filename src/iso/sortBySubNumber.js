export const { compare: compareBySubNumber } = new Intl.Collator(undefined, {
  numeric: true,
});

/**
 * 
 * @param {String[]} pathArr
 */
export function sortBySubNumber(pathArr) {
  return pathArr.sort(compareBySubNumber);
}
