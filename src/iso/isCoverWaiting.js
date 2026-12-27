/**
 * @param {Partial<CloudImageDescriptor>} video
 * @returns {boolean} true if the video service does not have the cover of the video yet
 */
export let isCoverWaiting = ({ cdnId, cover }) => Boolean(cover) && cover.videoId !== cdnId;

export default isCoverWaiting;
