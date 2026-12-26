/**
 * @template T
 * @param {T[]} items
 * @param {number} limit - how many items are processed at the same time
 * @param {(item: T) => Promise<void>} run
 */
export async function runLimited(items, limit, run) {
  let queue = items.values();
  await Promise.all(Array.from({
    length: limit,
  }, async () => {
    for (let item of queue) {
      await run(item);
    }
  }));
}

export default runLimited;
