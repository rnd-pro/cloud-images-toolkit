import fs from 'fs';
import { pipeline } from 'stream/promises';

/**
 * Files that are videos for CIT
 * @type {Record<string, string>}
 */
export const VIDEO_TYPES = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  // Browsers play it, but not with its own type
  mov: 'video/mp4',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
};

/**
 * @param {string | undefined} header - such as `bytes=0-1023`, `bytes=1024-` or `bytes=-500`
 * @param {number} size - of the file
 * @returns {{ start: number, end: number } | null} null for the whole file
 */
function getRange(header, size) {
  let [, first, last] = header?.match(/^bytes=(\d*)-(\d*)$/) || [];
  if (!first && !last) {
    return null;
  }
  return first ? {
    start: Number(first),
    end: Math.min(last ? Number(last) : Infinity, size - 1),
  } : {
    start: Math.max(size - Number(last), 0),
    end: size - 1,
  };
}

/**
 * Sends a video or its subtitles. A browser plays a video from any moment only if it can get parts of the file
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {string} filePath
 */
export async function sendVideoFile(req, res, filePath) {
  let { size } = await fs.promises.stat(filePath);
  let range = getRange(req.headers.range, size);
  let headers = {
    'Accept-Ranges': 'bytes',
    // Large files must not fill the disk for the second time
    'Cache-Control': 'no-store',
    'Content-Type': VIDEO_TYPES[filePath.split('.').pop().toLowerCase()] || 'text/plain; charset=utf-8',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
  };
  if (range && range.start > range.end) {
    res.writeHead(416, {
      ...headers,
      'Content-Range': `bytes */${size}`,
    });
    res.end();
    return;
  }
  let { start, end } = range || {
    start: 0,
    end: size - 1,
  };
  res.writeHead(range ? 206 : 200, {
    ...headers,
    'Content-Length': end - start + 1,
    ...(range && {
      'Content-Range': `bytes ${start}-${end}/${size}`,
    }),
  });
  if (!size) {
    res.end();
    return;
  }
  await pipeline(fs.createReadStream(filePath, {
    start,
    end,
  }), res).catch((error) => {
    // The player stops the loading when it has enough
    if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') {
      console.error('🔴 The video is not available:', error.message);
    }
  });
}

export default sendVideoFile;
