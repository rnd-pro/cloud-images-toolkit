/** @typedef {import('./components/cit-question/cit-question.js').Question} Question */

/**
 * @param {string[]} imgPaths - several images, or one that is not opened
 * @returns {Question}
 */
export function getLocalFilesQuestion(imgPaths) {
  let isOne = imgPaths.length === 1;
  return {
    title: 'Replace',
    subject: isOne ? `the local file ${imgPaths[0].split('/').pop()}` : `${imgPaths.length} local files`,
    pictures: imgPaths,
    text: `${isOne ? 'It has' : 'They have'} changes that are not uploaded, and they will be lost.`,
    actionText: 'Replace',
    isDangerous: true,
  };
}

/**
 * Runs an action that writes the local file. A file with changes that are not uploaded is replaced only after a question
 * @param {(isReplacing: boolean) => Promise<{ hasLocalChanges: boolean } | undefined>} run - returns nothing after an error
 * @param {(question: Question) => Promise<boolean>} ask
 * @returns {Promise<boolean>} true if it is done
 */
export async function askLocalFile(run, ask) {
  let result = await run(false);
  if (!result?.hasLocalChanges) {
    return Boolean(result);
  }
  let isAgreed = await ask({
    title: 'Replace the local file?',
    text: 'It has changes that are not uploaded, and they will be lost.',
    actionText: 'Replace',
    isDangerous: true,
  });
  return isAgreed && Boolean(await run(true));
}

export default askLocalFile;
