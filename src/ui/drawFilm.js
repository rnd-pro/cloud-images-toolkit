import { closeVideo, createHiddenVideo, showMoment } from './showMoment.js';

/** Vertical videos have narrow frames */
const MAX_FRAMES = 40;

/**
 * Draws frames of a video in one line, they appear one after another
 * @param {HTMLCanvasElement} canvas
 * @param {Object} options
 * @param {string} options.url
 * @param {number} options.length - of the video, in seconds
 * @param {AbortSignal} options.signal
 */
export async function drawFilm(canvas, { url, length, signal }) {
  let video = createHiddenVideo(url);
  signal.addEventListener('abort', () => closeVideo(video));
  await new Promise((resolve) => {
    video.onloadeddata = resolve;
  });
  let { videoWidth, videoHeight } = video;
  let { width, height } = canvas;
  let ctx = canvas.getContext('2d');
  let count = Math.max(1, Math.min(MAX_FRAMES, Math.round(width / (height * videoWidth / videoHeight))));
  let frameWidth = width / count;
  let scale = Math.max(frameWidth / videoWidth, height / videoHeight);
  let cutWidth = frameWidth / scale;
  let cutHeight = height / scale;
  for (let i = 0; i < count; i++) {
    await showMoment(video, (i + .5) / count * length);
    if (signal.aborted) {
      return;
    }
    ctx.drawImage(video, (videoWidth - cutWidth) / 2, (videoHeight - cutHeight) / 2, cutWidth, cutHeight, i * frameWidth, 0, frameWidth, height);
  }
  closeVideo(video);
}

export default drawFilm;
