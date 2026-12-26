/**
 * @typedef {Object} SourceFile
 * @property {string} path - name of the file, with folders if it was in a dropped folder
 * @property {File} file
 */

/**
 * @param {FileSystemDirectoryEntry} folder
 * @returns {Promise<FileSystemEntry[]>}
 */
async function readFolder(folder) {
  let reader = folder.createReader();
  /** @type {FileSystemEntry[]} */
  let entries = [];
  /** @type {FileSystemEntry[]} */
  let part;
  // Browsers give a large folder in parts
  do {
    part = await new Promise((resolve, reject) => {
      reader.readEntries(resolve, reject);
    });
    entries.push(...part);
  } while (part.length);
  return entries;
}

/**
 * @param {FileSystemEntry} entry
 * @returns {Promise<SourceFile[]>}
 */
async function readEntry(entry) {
  if (entry.isDirectory) {
    let entries = await readFolder(/** @type {FileSystemDirectoryEntry} */ (entry));
    return (await Promise.all(entries.map(readEntry))).flat();
  }
  return [
    {
      path: entry.fullPath.slice(1),
      file: await new Promise((resolve, reject) => {
        /** @type {FileSystemFileEntry} */ (entry).file(resolve, reject);
      }),
    },
  ];
}

/**
 * Has to be called during the `drop` event, the data is not available after it
 * @param {DataTransfer} dataTransfer
 * @returns {Promise<SourceFile[]>}
 */
export async function readDroppedFiles({ items }) {
  let sources = await Promise.all([...items].filter(({ kind }) => kind === 'file').map((item) => {
    let entry = item.webkitGetAsEntry();
    // A picture dragged from another page has no entry
    let file = entry ? null : item.getAsFile();
    return entry ? readEntry(entry) : file ? [
      {
        path: file.name,
        file,
      },
    ] : [];
  }));
  return sources.flat();
}

export default readDroppedFiles;
