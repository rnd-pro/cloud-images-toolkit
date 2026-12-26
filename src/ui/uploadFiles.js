import { WsClient } from './WsClient.js';

/**
 * @param {File} file
 * @returns {Promise<string>}
 */
function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    let reader = new FileReader();
    reader.onload = () => resolve(/** @type {string} */ (reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * @param {File[]} files
 * @param {string} folder - path with a slash at the end
 * @param {number} collectionIndex
 */
export async function uploadFiles(files, folder, collectionIndex) {
  await Promise.all(files.map(async (file) => {
    await WsClient.send({
      cmd: 'PUB_DATA_IMG',
      data: {
        localPath: folder + file.name,
        imgData: await readAsDataUrl(file),
        collectionIndex,
      },
    });
  }));
}

export default uploadFiles;
