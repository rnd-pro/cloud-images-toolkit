import { getCollectionIndex } from '../iso/collectionId.js';
import { Activity } from './Activity.js';
import { getCollection } from './CFG.js';
import FolderSync from './FolderSync.js';
import { hasNewContent } from './versionActions.js';

/**
 * @param {number} collectionIndex
 * @param {string} imgPath
 * @returns {Promise<string>} CDN ID of the image, a new one is uploaded before that
 */
async function getUploadedId(collectionIndex, imgPath) {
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
    throw new Error(`The cover is not uploaded: ${task?.error || `${imgPath} is not in the collection`}`);
  }
  return image.cdnId;
}

/**
 * Makes an image of the collection the cover of a video. It is sent to the video service at once, or after the processing
 * @param {Object} options
 * @param {CollectionId} options.collectionIndex - ID of the videos
 * @param {string} options.imgPath - the video
 * @param {string} [options.coverPath] - the image, without it the current cover is sent again
 * @param {number} [options.time] - seconds, if the image is a frame of the video
 */
export async function setCover({ collectionIndex, imgPath, coverPath, time }) {
  let video = FolderSync.getImages(collectionIndex)[imgPath];
  let cdnId = coverPath ? await getUploadedId(getCollectionIndex(collectionIndex), coverPath) : video?.cover?.cdnId;
  if (!video || !cdnId) {
    throw new Error('This video is not in the collection any more');
  }
  let frameTime = coverPath ? time : video.cover.time;
  FolderSync.edit({
    [imgPath]: {
      cover: {
        cdnId,
        ...(frameTime !== undefined && {
          time: frameTime,
        }),
      },
    },
  }, collectionIndex);
}

export default setCover;
