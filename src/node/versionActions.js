import fs from 'fs';
import { runLimited } from '../iso/runLimited.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { Activity } from './Activity.js';
import { CDN_REQUESTS_LIMIT, uploadToCdn } from './cdn.js';
import { getContentHash, getFileHash, writeFileSafely } from './files.js';
import { getFileInfo } from './getFileInfo.js';
import { findVersion, getUsedIds, getVersions, setVersion, withoutVersions } from './imageVersions.js';
import { getErrorMessage } from './request.js';
import { SyncData } from './SyncData.js';

/**
 * @param {string} imgPath
 * @param {CloudImageDescriptor} image
 * @returns {Promise<boolean>} true if the local file is not uploaded
 */
export async function hasNewContent(imgPath, image) {
  let sha256 = await getFileHash(imgPath);
  return !getVersions(image).some((version) => version.sha256 === sha256);
}

/**
 * @param {Collection} collection
 * @param {CdnImageVersion} version
 * @returns {Promise<Buffer>}
 */
async function downloadVersion({ cfg, connector }, version) {
  try {
    return Buffer.from(await connector.fetchBlob(version, cfg, Activity.get(cfg).request));
  } catch (error) {
    throw new Error(`This version can not be downloaded from the CDN: ${getErrorMessage(error)}`);
  }
}

/**
 * @param {Collection} collection
 * @param {Object} options
 * @param {string} options.imgPath
 * @param {string} options.cdnId - ID of the current version or of an old one
 * @returns {Promise<Uint8Array>} the file as it was uploaded
 */
export async function readVersion(collection, { imgPath, cdnId }) {
  let image = SyncData.get(collection.cfg).read()[imgPath];
  let version = image && getVersions(image).find((item) => item.cdnId === cdnId);
  if (!version) {
    throw new Error('This version is not in the collection any more.');
  }
  let isLocal = version.sha256 && fs.existsSync(imgPath) && await getFileHash(imgPath) === version.sha256;
  return isLocal ? fs.promises.readFile(imgPath) : downloadVersion(collection, version);
}

/**
 * Uploads another picture as a new version of an image. A local file gets the same content
 * @param {Collection} collection
 * @param {Object} options
 * @param {string} options.imgPath
 * @param {Uint8Array<ArrayBuffer>} options.imgBytes
 * @param {ImageEdits} [options.edits] - only for a picture that is made from one of the versions
 * @param {boolean} [options.isReplacing] - a local file with changes that are not uploaded is replaced only with it
 * @returns {Promise<{ hasLocalChanges: boolean }>} nothing is changed if it is true
 */
export async function saveNewVersion(collection, { imgPath, imgBytes, edits, isReplacing = false }) {
  let syncData = SyncData.get(collection.cfg);
  let images = syncData.read();
  let image = images[imgPath];
  if (!image) {
    throw new Error('The image is not in the collection any more.');
  }
  if (edits && !getUsedIds([image]).has(edits.source)) {
    throw new Error('The version that you have edited is not in the collection any more.');
  }
  let hasFile = fs.existsSync(imgPath);
  if (hasFile && !isReplacing && await hasNewContent(imgPath, image)) {
    return {
      hasLocalChanges: true,
    };
  }

  let fileInfo = getFileInfo(imgPath, imgBytes);
  let sha256 = getContentHash(imgBytes);
  let version = findVersion(Object.values(images), sha256) || {
    ...await uploadToCdn(collection, {
      bytes: imgBytes,
      fileName: fileInfo.imageName,
      imgPath,
      sha256,
      isIdUsed: (cdnId) => getUsedIds(Object.values(syncData.read())).has(cdnId),
    }),
    sha256,
  };
  syncData.update((data) => {
    if (Object.hasOwn(data, imgPath)) {
      data[imgPath] = {
        ...setVersion(data[imgPath], {
          ...version,
          edits,
        }),
        ...fileInfo,
      };
    }
  });
  if (hasFile) {
    // After the sync data, otherwise the file is taken for a changed image
    writeFileSafely(imgPath, imgBytes);
  }
  syncData.save();
  Activity.get(collection.cfg).finish(imgPath, syncData.read()[imgPath]);
  return {
    hasLocalChanges: false,
  };
}

/**
 * Makes an old version current again, the current one becomes old. A local file gets the same content
 * @param {Collection} collection
 * @param {Object} options
 * @param {string} options.imgPath
 * @param {string} options.cdnId - ID of the old version
 * @param {boolean} [options.isReplacing] - a local file with changes that are not uploaded is replaced only with it
 * @returns {Promise<{ hasLocalChanges: boolean }>} nothing is changed if it is true
 */
export async function restoreVersion(collection, { imgPath, cdnId, isReplacing = false }) {
  let syncData = SyncData.get(collection.cfg);
  let image = syncData.read()[imgPath];
  let version = image?.oldVersions?.find((oldVersion) => oldVersion.cdnId === cdnId);
  if (!version) {
    throw new Error('This version is not in the collection any more.');
  }
  let hasFile = fs.existsSync(imgPath);
  if (hasFile && !isReplacing && await hasNewContent(imgPath, image)) {
    return {
      hasLocalChanges: true,
    };
  }

  let imgBytes = await downloadVersion(collection, version);
  let fileInfo = getFileInfo(imgPath, imgBytes);
  syncData.update((data) => {
    if (Object.hasOwn(data, imgPath)) {
      data[imgPath] = {
        ...setVersion(data[imgPath], {
          ...version,
          ...(hasFile && {
            // A CDN can return a file that differs from the uploaded one
            sha256: getContentHash(imgBytes),
          }),
        }),
        ...fileInfo,
      };
    }
  });
  if (hasFile) {
    // After the sync data, otherwise the file is taken for a changed image
    writeFileSafely(imgPath, imgBytes);
  }
  syncData.save();
  return {
    hasLocalChanges: false,
  };
}

/**
 * Deletes old versions of an image. A CDN copy that is used by another image stays on the CDN, and a video on another service stays there
 * @param {Collection} collection
 * @param {Object} options
 * @param {string} options.imgPath
 * @param {string[]} options.cdnIds
 * @returns {Promise<SyncResult>}
 */
export async function deleteVersions({ cfg, connector }, { imgPath, cdnIds }) {
  let syncData = SyncData.get(cfg);
  let images = syncData.read();
  let versions = (images[imgPath]?.oldVersions || []).filter(({ cdnId }) => cdnIds.includes(cdnId));
  let usedIds = getUsedIds(Object.entries(images).map(([key, image]) => {
    return key === imgPath ? withoutVersions(image, cdnIds) : image;
  }));
  /** @type {string[]} */
  let errors = [];

  await runLimited(versions, CDN_REQUESTS_LIMIT, async (version) => {
    try {
      if (!usedIds.has(version.cdnId) && !isOnOtherService(cfg, version.cdnId)) {
        await connector.remove(version, cfg, Activity.get(cfg).request);
      }
      syncData.update((data) => {
        if (Object.hasOwn(data, imgPath)) {
          data[imgPath] = withoutVersions(data[imgPath], [
            version.cdnId,
          ]);
        }
      });
    } catch (error) {
      errors.push(getErrorMessage(error));
    }
  });
  syncData.save();
  return {
    done: versions.length - errors.length,
    failed: errors.length,
    errors,
  };
}
