/**
 * Runs an action that writes the local file. A file with changes that are not uploaded is replaced only after a question
 * @param {(isReplacing: boolean) => Promise<{ hasLocalChanges: boolean } | undefined>} run - returns nothing after an error
 * @param {(question: import('./components/cit-question/cit-question.js').Question) => Promise<boolean>} ask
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
