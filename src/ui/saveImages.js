import { runLimited } from '../iso/runLimited.js';
import { getLocalFilesQuestion } from './askLocalFile.js';

/** @typedef {import('./prepareEdits.js').SaveAction} SaveAction */

/**
 * Saves several images. The ones whose local files have changes wait for one question
 * @template {{ imgPath: string }} T
 * @param {T[]} images
 * @param {Object} options
 * @param {number} options.limit - how many images are saved at the same time
 * @param {(image: T) => Promise<SaveAction>} options.prepare
 * @param {(image: T, state: ActivityState, error?: string) => void} options.onState - "waiting" is the last one if the work is stopped
 * @param {(question: import('./askLocalFile.js').Question) => Promise<boolean>} options.ask
 * @param {AbortSignal} [options.signal] - stops the work, but what is being uploaded is finished
 */
export async function saveImages(images, { limit, prepare, onState, ask, signal }) {
  /** @type {{ image: T, save: SaveAction }[]} */
  let delayed = [];

  /**
   * @param {T} image
   * @param {() => Promise<boolean>} save - returns false if the image has to wait
   */
  let run = async (image, save) => {
    if (signal?.aborted) {
      return;
    }
    onState(image, 'running');
    try {
      onState(image, await save() ? 'done' : 'waiting');
    } catch (error) {
      if (signal?.aborted) {
        onState(image, 'waiting');
      } else {
        onState(image, 'failed', error.message);
      }
    }
  };

  images.forEach((image) => onState(image, 'waiting'));
  await runLimited(images, limit, (image) => run(image, async () => {
    let save = await prepare(image);
    let { hasLocalChanges } = await save(false);
    if (hasLocalChanges) {
      delayed.push({
        image,
        save,
      });
    }
    return !hasLocalChanges;
  }));

  if (!delayed.length || signal?.aborted) {
    return;
  }
  if (await ask(getLocalFilesQuestion(delayed.map(({ image }) => image.imgPath)))) {
    await runLimited(delayed, limit, ({ image, save }) => run(image, async () => {
      await save(true);
      return true;
    }));
  } else {
    delayed.forEach(({ image }) => onState(image, 'failed', 'the local file has changes that are not uploaded'));
  }
}

export default saveImages;
