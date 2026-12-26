/**
 * 
 * @param {Object<string, CloudImageDescriptor>} data 
 * @param {string} srcFolder 
 * @param {string} filter 
 * @param {string} tagsFilter
 * @param {boolean} [isFolderPath] - the filter is a path of the opened folder, not a pattern
 * @returns 
 */
export function getFilesAndFolders(data, srcFolder = '', filter = '', tagsFilter = '', isFolderPath = false) {
  /** @type {Object<string, CloudImageDescriptor>} */
  let files = {};
  /** @type {Object<string, {size: number, path: string, content: string[]}>} */
  let folders = {};

  for (let key in data) {
    let fileKey = key.replace(srcFolder, '');
    let tags = data[key].tags || [];
    let hasTag = !tagsFilter || tags.some(t => t.toLowerCase().includes(tagsFilter.toLowerCase().trim()));
    
    let isMatched = isFolderPath ? fileKey.startsWith(filter) : fileKey.includes(filter);

    if (isMatched && hasTag) {
      let matchEnd = fileKey.indexOf(filter) + filter.length;
      if (filter && !filter.endsWith('/')) {
        // The pattern can match a part of a folder name, the rest of the name is not a subfolder
        let segmentEnd = fileKey.indexOf('/', matchEnd);
        matchEnd = segmentEnd === -1 ? fileKey.lastIndexOf('/') + 1 : segmentEnd;
      }
      let itemPath = fileKey.slice(matchEnd);
      if (itemPath.startsWith('/')) {
        itemPath = itemPath.slice(1);
      }
      let folder = itemPath.includes('/') ? itemPath.split('/')[0] : null;
      if (folder) { 
        if (!folders[folder]) {  
          folders[folder] = {
            size: 1,
            path: fileKey.slice(0, fileKey.length - itemPath.length) + folder,
            content: [key],
          };
        } else {
          folders[folder].size++;
          folders[folder].content.push(key);
        }
      } else {
        files[key] = data[key];
      } 
    }
  } 

  return {
    files,
    folders,
  };
}