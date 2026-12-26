/**
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
export function compareBySubNumber(a, b) {
  return a.localeCompare(b, undefined, { numeric: true });
}

/**
 * 
 * @param {String[]} pathArr
 */
export function sortBySubNumber(pathArr) {
  return pathArr.sort(compareBySubNumber);
}
