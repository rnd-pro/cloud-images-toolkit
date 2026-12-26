/** @type {(name: string) => string} */
export let getPlural = (name) => name.endsWith('y') ? `${name.slice(0, -1)}ies` : `${name}s`;

/**
 * @param {number} count
 * @param {string} name
 */
export let getCountText = (count, name) => `${count} ${count === 1 ? name : getPlural(name)}`;

export default getCountText;
