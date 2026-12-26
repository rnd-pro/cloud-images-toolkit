import FolderSync from './FolderSync.js';

const URL_PATTERN = /^\/local-images\/(\d+)$/;

const IMAGE_FORMATS = {
  jpg: 'jpeg',
  svg: 'svg+xml',
};

/**
 * Files of the image folder: `/local-images/<collection>?path=<image path>`.
 * The dashboard shows images before they are uploaded and saves new files here
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @returns {Promise<boolean>} false if the request is for something else
 */
export async function handleLocalImage(req, res) {
  let { pathname, searchParams } = new URL(req.url, 'http://localhost');
  let [, collectionIndex] = pathname.match(URL_PATTERN) || [];
  let imgPath = searchParams.get('path');
  if (!collectionIndex || !imgPath) {
    return false;
  }

  if (req.method === 'PUT') {
    try {
      FolderSync.saveFile(imgPath, Buffer.concat(await Array.fromAsync(req)), {
        collectionIndex: Number(collectionIndex),
        isReplacing: searchParams.has('replace'),
      });
      res.writeHead(204);
      res.end();
    } catch (error) {
      console.error('🔴 The file is not saved:', error.message);
      res.writeHead(400, {
        'Content-Type': 'text/plain; charset=utf-8',
      });
      res.end(error.message);
    }
    return true;
  }

  let content = req.method === 'GET' && FolderSync.readFile(imgPath, Number(collectionIndex));
  if (!content) {
    return false;
  }
  let type = imgPath.split('.').pop().toLowerCase();
  res.writeHead(200, {
    'Content-Type': `image/${IMAGE_FORMATS[type] || type}`,
    'Cache-Control': 'no-cache',
    // An SVG file can have scripts, and other websites must not use the files
    'Content-Security-Policy': "sandbox; default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'",
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(content);
  return true;
}

export default handleLocalImage;
