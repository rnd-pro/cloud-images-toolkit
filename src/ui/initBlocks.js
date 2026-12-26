/**
 * Blocks of a panel stay folded or open between visits
 * @param {any} panel - its blocks are `<details block="name">`
 */
export function initBlocks(panel) {
  /** @type {HTMLDetailsElement[]} */
  let blocks = [...panel.querySelectorAll('details[block]')];
  let getName = (/** @type {Element} */ el) => el.getAttribute('block');
  let names = blocks.map(getName);

  blocks.forEach((el) => {
    el.open = !panel.$['^foldedBlocks'].includes(getName(el));
    el.addEventListener('toggle', () => {
      panel.$['^foldedBlocks'] = [
        ...panel.$['^foldedBlocks'].filter((name) => !names.includes(name)),
        ...blocks.filter(({ open }) => !open).map(getName),
      ];
    });
  });
}

export default initBlocks;
