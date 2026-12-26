import { compareBySubNumber } from '../iso/sortBySubNumber.js';

/**
 * @typedef {Object} FolderNode
 * @property {string} name
 * @property {string} path - with a slash at the end
 * @property {number} size - number of images, with all subfolders
 * @property {FolderNode[]} folders
 */

/**
 * @param {string} path
 * @returns {FolderNode}
 */
function createNode(path) {
  return {
    name: path.split('/').at(-2),
    path,
    size: 0,
    folders: [],
  };
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {string} srcFolder
 * @returns {FolderNode}
 */
export function getFolderTree(images, srcFolder) {
  let root = createNode(srcFolder);
  let nodes = new Map([[srcFolder, root]]);
  for (let imgPath in images) {
    let parent = root;
    parent.size++;
    for (let name of imgPath.replace(srcFolder, '').split('/').slice(0, -1)) {
      let path = `${parent.path}${name}/`;
      let node = nodes.get(path);
      if (!node) {
        node = createNode(path);
        nodes.set(path, node);
        parent.folders.push(node);
      }
      node.size++;
      parent = node;
    }
  }
  for (let { folders } of nodes.values()) {
    folders.sort((a, b) => compareBySubNumber(a.name, b.name));
  }
  return root;
}

export default getFolderTree;
