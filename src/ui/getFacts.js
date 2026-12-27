import { findImages } from '../iso/findImages.js';
import { getFilesAndFolders } from './getFilesAndFolders.js';

/**
 * @typedef {Object} Fact
 * @property {string} name
 * @property {string} text
 * @property {string} value - the full value for copying, empty if there is nothing to copy
 */

export const DIFFERENT = 'Different';

let dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
});

/** @param {string} [date] */
export function formatDate(date) {
  let time = Date.parse(date);
  return Number.isNaN(time) ? '' : dateFormat.format(time);
}

/** @param {{ width: string | number, height: string | number }} image */
export let formatSize = ({ width, height }) => width && height ? `${width} x ${height}` : '';

/** @param {number} bytes */
export function formatFileSize(bytes) {
  if (bytes < 1e6) {
    return `${Math.ceil(bytes / 1e3)} KB`;
  }
  return bytes < 1e9 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e9).toFixed(1)} GB`;
}

/** @param {string[]} values */
export function getCommonValue(values) {
  return values.every((value) => value === values[0]) ? values[0] : undefined;
}

/**
 * @param {Readonly<Object<string, CloudImageDescriptor>>} images
 * @param {string} folder - with a slash at the end
 * @param {string} [name] - of the files
 * @returns {Fact[]}
 */
export function getFolderFacts(images, folder, name = 'Images') {
  let imgPaths = findImages(images, {
    folder,
  });
  let lastDate = imgPaths.reduce((date, imgPath) => {
    let { cdnId, uploadDate } = images[imgPath];
    return cdnId && uploadDate > date ? uploadDate : date;
  }, '');
  return [
    {
      name,
      text: String(imgPaths.length),
      value: '',
    },
    {
      name: 'Folders',
      text: String(getFilesAndFolders(imgPaths, folder).folders.length),
      value: '',
    },
    {
      name: 'Without description',
      text: String(imgPaths.filter((imgPath) => !images[imgPath].alt).length),
      value: '',
    },
    {
      name: 'Last upload',
      text: formatDate(lastDate),
      value: '',
    },
  ];
}

/**
 * @param {string} imgPath
 * @param {CloudImageDescriptor} image
 * @param {string} srcFolder
 * @returns {Fact[]}
 */
export function getImageFacts(imgPath, image, srcFolder) {
  let { cdnId, uploadDate, aspectRatio, srcFormat } = image;
  let size = formatSize(image);
  return [
    {
      name: 'Path',
      text: imgPath.replace(srcFolder, ''),
      value: imgPath,
    },
    {
      name: 'Uploaded',
      text: formatDate(uploadDate),
      value: uploadDate,
    },
    {
      name: 'Size',
      text: size && `${size}, ${aspectRatio}`,
      value: size,
    },
    {
      name: 'Type',
      text: srcFormat,
      value: srcFormat,
    },
    {
      name: 'CDN ID',
      text: cdnId,
      value: cdnId,
    },
  ];
}

/**
 * @param {CloudImageDescriptor[]} images
 * @returns {Fact[]} what the images have in common
 */
export function getCommonFacts(images) {
  return [
    {
      name: 'Uploaded',
      text: getCommonValue(images.map(({ uploadDate }) => formatDate(uploadDate))) ?? DIFFERENT,
      value: '',
    },
    {
      name: 'Size',
      text: getCommonValue(images.map(formatSize)) ?? DIFFERENT,
      value: '',
    },
    {
      name: 'Type',
      text: getCommonValue(images.map(({ srcFormat }) => srcFormat)) ?? DIFFERENT,
      value: '',
    },
  ];
}

/**
 * @param {CollectionReport} report
 * @returns {Fact[]}
 */
export function getReportFacts({ imagesCount, withoutLocalFile, notUploaded, missingOnCdn, outdated }) {
  return Object.entries({
    'Images': imagesCount,
    'Without a local file': withoutLocalFile,
    'Not uploaded': notUploaded.length,
    'Missing on the CDN': missingOnCdn.length,
    'Old local file': outdated.length,
  }).map(([name, count]) => ({
    name,
    text: String(count),
    value: '',
  }));
}
