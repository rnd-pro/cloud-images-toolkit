import { withFreeNames } from './uploadPlan.js';

/**
 * Finds a place for the new cover of a video. Only a picture that was saved for the same video before is replaced
 * @param {Object} options
 * @param {Readonly<Record<string, CloudImageDescriptor>>} options.videos
 * @param {string} options.imgPath - the video
 * @param {Readonly<Record<string, CloudImageDescriptor>>} options.images
 * @param {string} options.folder - for covers, with a slash at the end
 * @param {string} options.videoFolder
 * @param {string} options.type - extension of the picture
 * @returns {{ coverPath: string, isReplacing: boolean }}
 */
export function getCoverTarget({ videos, imgPath, images, folder, videoFolder, type }) {
  let base = folder + imgPath.slice(videoFolder.length, imgPath.lastIndexOf('.'));
  let oldPath = videos[imgPath].cover?.imgPath || '';
  let isOwn = oldPath.startsWith(base) && /^(-\d+)?$/.test(oldPath.slice(base.length, oldPath.lastIndexOf('.'))) && oldPath.endsWith(`.${type}`);
  let isShared = Object.keys(videos).some((path) => path !== imgPath && videos[path].cover?.imgPath === oldPath);
  if (isOwn && !isShared) {
    return {
      coverPath: oldPath,
      isReplacing: true,
    };
  }
  let [target] = withFreeNames([
    {
      imgPath: `${base}.${type}`,
      file: null,
    },
  ], Object.keys(images));
  return {
    coverPath: target.imgPath,
    isReplacing: false,
  };
}

export default getCoverTarget;
