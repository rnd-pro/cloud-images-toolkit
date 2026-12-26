import { createInterface } from 'readline/promises';

/**
 * @param {string} question
 * @param {string} defaultAnswer - used when nobody can answer, for example on a CI server
 * @returns {Promise<string>}
 */
export async function ask(question, defaultAnswer) {
  if (!process.stdin.isTTY) {
    return defaultAnswer;
  }
  let rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    return (await rl.question(question)).trim() || defaultAnswer;
  } finally {
    rl.close();
  }
}

export default ask;
