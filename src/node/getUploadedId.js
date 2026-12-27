import { Activity } from './Activity.js';
import { getCollection } from './CFG.js';
import FolderSync from './FolderSync.js';
import { hasNewContent } from './versionActions.js';

/**
 * @param {number} collectionIndex
 * @param {string} imgPath
 * @returns {Promise<string>} CDN ID of the image, a new one is uploaded before that
 */
export async function getUploadedId(collectionIndex, imgPath) {
  let getImage = async () => {
    let image = FolderSync.getImages(collectionIndex)[imgPath];
    let isUploaded = image && !(FolderSync.findFile(imgPath, collectionIndex) && await hasNewContent(imgPath, image));
    return isUploaded ? image : null;
  };

  let image = await getImage();
  if (!image) {
    await FolderSync.sync(collectionIndex);
    image = await getImage();
  }
  if (!image) {
    let task = Activity.get(getCollection(collectionIndex).cfg).tasks.find((item) => item.imgPath === imgPath);
    throw new Error(`The image is not uploaded: ${task?.error || `${imgPath} is not in the collection`}`);
  }
  return image.cdnId;
}

export default getUploadedId;
