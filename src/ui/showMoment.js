/** A browser does not report a frame that is already shown */
const FRAME_WAIT = 100;

/**
 * @param {string} url
 * @returns {HTMLVideoElement} it is silent, for work with frames outside of the page
 */
export function createHiddenVideo(url) {
  let video = document.createElement('video');
  // The frames of a video from another site can be read only with it
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  return video;
}

/**
 * The browser stops the loading of the file
 * @param {HTMLVideoElement} video
 */
export function closeVideo(video) {
  video.pause();
  video.removeAttribute('src');
  video.load();
}

/**
 * @param {HTMLVideoElement} video
 * @param {number} time - seconds
 * @returns {Promise<void>} when the frame can be drawn
 */
export async function showMoment(video, time) {
  let frame = new Promise((resolve) => {
    video.requestVideoFrameCallback?.(resolve);
    video.addEventListener('seeked', () => window.setTimeout(resolve, FRAME_WAIT), {
      once: true,
    });
  });
  let end = new Promise((resolve) => {
    video.addEventListener('seeked', resolve, {
      once: true,
    });
  });
  video.currentTime = time;
  await end;
  await frame;
}

export default showMoment;
