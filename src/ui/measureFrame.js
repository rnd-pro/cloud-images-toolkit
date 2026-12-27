import { closeVideo, createHiddenVideo } from './showMoment.js';

const FRAMES_COUNT = 12;
const TIME_LIMIT = 1500;

/** The times in a file can be rounded to milliseconds */
const TOLERANCE = .2;

/**
 * A video file does not tell its frame rate, so its beginning is played without sound
 * @param {string} url
 * @returns {Promise<number>} seconds, 0 if it is unknown
 */
export async function measureFrame(url) {
  let video = createHiddenVideo(url);
  /** @type {VideoFrameCallbackMetadata[]} */
  let frames = [];
  await /** @type {Promise<void>} */ (new Promise((resolve) => {
    let onFrame = (/** @type {number} */ now, /** @type {VideoFrameCallbackMetadata} */ frame) => {
      frames.push(frame);
      if (frames.length < FRAMES_COUNT) {
        video.requestVideoFrameCallback(onFrame);
      } else {
        resolve();
      }
    };
    video.requestVideoFrameCallback?.(onFrame);
    video.onended = () => resolve();
    video.onerror = () => resolve();
    window.setTimeout(resolve, TIME_LIMIT);
    video.play().catch(() => resolve());
  }));
  closeVideo(video);

  let lengths = frames.slice(1).map(({ mediaTime, presentedFrames }, index) => {
    return (mediaTime - frames[index].mediaTime) / (presentedFrames - frames[index].presentedFrames);
  }).filter((length) => length > 0 && length < Infinity).sort((a, b) => a - b);
  let usual = lengths[Math.floor(lengths.length / 2)] || 0;
  let similar = lengths.filter((length) => Math.abs(length / usual - 1) < TOLERANCE);
  return similar.reduce((sum, length) => sum + length, 0) / similar.length || 0;
}

export default measureFrame;
