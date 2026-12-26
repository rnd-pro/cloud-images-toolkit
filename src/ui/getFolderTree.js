import { compareBySubNumber } from '../iso/sortBySubNumber.js';

/**
 * @typedef {Object} FolderNode
 * @property {string} name
 * @property {string} path - from the image folder, with a slash at the end
 * @property {number} size - number of images, with all subfolders
 * @property {FolderNode[]} folders
 */

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {string} srcFolder
 * @returns {FolderNode}
 */
export function getFolderTree(images, srcFolder) {
  /** @type {Map<string, FolderNode>} */
  let nodes = new Map();

  /**
   * @param {string} path
   * @returns {FolderNode}
   */
  let getNode = (path) => {
    let node = nodes.get(path);
    if (!node) {
      node = {
        name: (path || srcFolder).split('/').at(-2),
        path,
        size: 0,
        folders: [],
      };
      nodes.set(path, node);
    }
    return node;
  };

  let root = getNode('');
  for (let imgPath in images) {
    let parent = root;
    parent.size++;
    for (let name of imgPath.replace(srcFolder, '').split('/').slice(0, -1)) {
      let path = `${parent.path}${name}/`;
      let isNew = !nodes.has(path);
      let node = getNode(path);
      if (isNew) {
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
