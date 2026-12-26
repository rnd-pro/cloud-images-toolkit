import { compareBySubNumber } from '../iso/sortBySubNumber.js';

/**
 * @param {string[]} imgPaths
 * @param {string} [folder] - beginning of the paths, with a slash at the end
 * @returns {{ files: string[], folders: { name: string, path: string, content: string[] }[] }}
 */
export function getFilesAndFolders(imgPaths, folder = '') {
  /** @type {string[]} */
  let files = [];
  /** @type {Map<string, string[]>} */
  let folders = new Map();

  for (let imgPath of imgPaths) {
    if (!imgPath.startsWith(folder)) {
      continue;
    }
    let nameEnd = imgPath.indexOf('/', folder.length);
    if (nameEnd === -1) {
      files.push(imgPath);
      continue;
    }
    let name = imgPath.slice(folder.length, nameEnd);
    let content = folders.get(name);
    if (content) {
      content.push(imgPath);
    } else {
      folders.set(name, [imgPath]);
    }
  }

  return {
    files,
    folders: [...folders].map(([name, content]) => ({
      name,
      path: `${folder}${name}/`,
      content,
    })).sort((a, b) => compareBySubNumber(a.name, b.name)),
  };
}

export default getFilesAndFolders;
