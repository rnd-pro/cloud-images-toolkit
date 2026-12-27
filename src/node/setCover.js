import { getCollectionIndex } from '../iso/collectionId.js';
import FolderSync from './FolderSync.js';
import { getUploadedId } from './getUploadedId.js';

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
