import fs from 'fs';
import path from 'path';
import { configs, connectors, getCollection } from './CFG.js';
import { getAspectRatio } from '../iso/getAspectRatio.js';
import { imageSize } from 'image-size';
import { fillTpl } from '../iso/fillTpl.js';
import { request } from './request.js';

const DEFAULT_IMG_TYPES = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'];
const UPLOAD_RETRIES = 3;

/**
 * @param {CITConfig} cfg
 * @returns {string[]}
 */
function getImgTypes(cfg) {
  return cfg.imgTypes?.length ? cfg.imgTypes : DEFAULT_IMG_TYPES;
}

/**
 * @param {string} syncDataPath
 * @returns {Object<string, CloudImageDescriptor>}
 */
function getImgCloudData(syncDataPath) {
  /** @type {Object<string, CloudImageDescriptor>} */
  let imgCloudData = {};
  if (fs.existsSync(syncDataPath)) {
    imgCloudData = JSON.parse(fs.readFileSync(syncDataPath).toString());
  }
  return imgCloudData;
}

/** @param {string} fullPath */
export function checkDir(fullPath) {
  fs.mkdirSync(path.dirname(fullPath), {
    recursive: true,
  });
}

/**
 * Always reads the file before a change: requests to the CDN take time,
 * and the data may be edited while they are in progress
 * @param {CITConfig} cfg
 * @param {(imgCloudData: Object<string, CloudImageDescriptor>) => void} change
 */
function updateSyncData(cfg, change) {
  let imgCloudData = getImgCloudData(cfg.syncDataPath);
  change(imgCloudData);
  checkDir(cfg.syncDataPath);
  fs.writeFileSync(cfg.syncDataPath, JSON.stringify(imgCloudData, null, 2));
}

/**
 * @param {string} folder
 * @param {string} filePath
 * @returns {boolean}
 */
function isInsideFolder(folder, filePath) {
  let relative = path.relative(path.resolve(folder), path.resolve(filePath));
  return !!relative && relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative);
}

/**
 * @param {string} initFolderPath
 * @param {string[]} imgTypes
 * @returns {string[]}
 */
function findAllImages(initFolderPath, imgTypes) {
  /** @type {String[]} */
  let result = [];
    
  function processPath(path) {
    let files = fs.readdirSync(path);
    
    files.forEach(file => {
      const fullPath = `${path}/${file}`.replaceAll('//', '/');
      const stat = fs.lstatSync(fullPath);
      
      if (stat.isDirectory()) {
        processPath(fullPath);
      } else if (stat.isFile()) {
        const ext = file.split('.').pop().toLowerCase();
        if (imgTypes.includes(ext)) {
          result.push(fullPath);
        }
      }
    });
  }
  
  processPath(initFolderPath);
  return result;
}

/**
 * @param {number} ms 
 * @returns {Promise<void>}
 */
let waitFor = (ms) => {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
};

/**
 * @param {string} imgPath
 * @param {CITConfig} cfg
 * @param {CdnConnector | null} connector
 * @returns {Promise<CloudImageDescriptor>}
 */
async function uploadImage(imgPath, cfg, connector) {
  let imgBytes = fs.readFileSync(imgPath);
  let imgDimensions = imageSize(new Uint8Array(imgBytes));
  let fileName = imgPath.split('/').pop();

  /** @type {CdnUploadResult} */
  let uploadResult;

  if (connector) {
    uploadResult = await connector.upload(imgBytes, fileName, cfg, imgPath);
  } else {
    let formData = new FormData();
    formData.append('file', new File([imgBytes], fileName));
    formData.append('metadata', JSON.stringify({
      localPath: imgPath,
    }));
    let uploadUrl = fillTpl(cfg.uploadUrlTemplate, {
      PROJECT: cfg.projectId,
    });
    let response = await (await request(uploadUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cfg.apiKey}`,
      },
      body: formData,
    })).json();
    uploadResult = {
      cdnId: response.result.id,
      uploadDate: response.result.uploaded,
    };
  }

  if (!uploadResult.cdnId) {
    throw new Error('The CDN returned no image ID');
  }

  return {
    ...uploadResult,
    imageName: fileName,
    alt: '',
    tags: [],
    width: imgDimensions.width.toString(),
    height: imgDimensions.height.toString(),
    aspectRatio: getAspectRatio(imgDimensions.width, imgDimensions.height),
    srcFormat: imgPath.split('.').pop().toUpperCase(),
  };
}

/**
 * @param {CITConfig} cfg
 * @param {CdnConnector | null} connector
 * @returns {Promise<SyncResult>}
 */
async function uploadNewImages(cfg, connector) {
  let result = {
    done: 0,
    failed: 0,
  };
  let imgCloudData = getImgCloudData(cfg.syncDataPath);
  let newImages = findAllImages(cfg.imgSrcFolder, getImgTypes(cfg)).filter((imgPath) => {
    return !Object.hasOwn(imgCloudData, imgPath);
  });

  for (let imgPath of newImages) {
    if (!fs.existsSync(imgPath)) {
      continue;
    }
    console.log(`[${cfg.name}] Uploading image: `, imgPath);
    try {
      let imgDesc = await uploadImage(imgPath, cfg, connector);
      updateSyncData(cfg, (data) => {
        data[imgPath] = imgDesc;
      });
      result.done++;
    } catch (error) {
      console.error(`[${cfg.name}] Error uploading image "${imgPath}":`, error.message || error);
      result.failed++;
    }
  }

  return result;
}

/**
 * @param {CITConfig} cfg
 * @param {CdnConnector | null} connector
 * @returns {Promise<SyncResult>}
 */
async function processSrcFolder(cfg, connector) {
  let done = 0;
  let failed = 0;
  for (let attempt = 0; attempt <= UPLOAD_RETRIES; attempt++) {
    if (attempt) {
      await waitFor(2000);
    }
    let result = await uploadNewImages(cfg, connector);
    done += result.done;
    failed = result.failed;
    if (!failed) {
      break;
    }
  }
  return {
    done,
    failed,
  };
}

/**
 * Only one upload run per collection works at a time: parallel runs upload the same image twice.
 * A call during a run starts one more run after it.
 * @param {CITConfig} cfg
 * @param {CdnConnector | null} connector
 * @param {(result: SyncResult) => void} [onUpdate]
 * @returns {() => Promise<void>}
 */
function createSyncTask(cfg, connector, onUpdate) {
  let isRunning = false;
  let isQueued = false;

  return async () => {
    isQueued = true;
    if (isRunning) {
      return;
    }
    isRunning = true;
    try {
      while (isQueued) {
        isQueued = false;
        let result = await processSrcFolder(cfg, connector);
        if (result.done || result.failed) {
          console.log(`[${cfg.name}] ${result.failed ? 'Uploading finished with errors' : 'Uploading finished successfully'}`);
          onUpdate?.(result);
        }
      }
    } catch (error) {
      console.error(`[${cfg.name}] Sync error:`, error.message || error);
    } finally {
      isRunning = false;
    }
  };
}

export class FolderSync {

  /** @param {(result: SyncResult) => void} [onUpdate] */
  static startAll(onUpdate) {
    configs.forEach((cfg, i) => {
      fs.mkdirSync(cfg.imgSrcFolder, {
        recursive: true,
      });

      let sync = createSyncTask(cfg, connectors[i], onUpdate);
      /** @type {ReturnType<typeof setTimeout>} */
      let watchTimeout;

      sync();

      fs.watch(cfg.imgSrcFolder, {
        recursive: true,
      }, () => {
        clearTimeout(watchTimeout);
        watchTimeout = setTimeout(sync, 1000);
      });
    });
  }

  /** @deprecated Use startAll() */
  static start() {
    FolderSync.startAll();
  }

  /**
   * @param {string} syncDataPath
   * @param {Object<string, CloudImageDescriptor>} imgCloudData 
   * @returns {Promise<void>}
   */
  static writeSyncData(syncDataPath, imgCloudData) {
    return new Promise((resolve, reject) => {
      try {
        checkDir(syncDataPath);
        fs.writeFileSync(syncDataPath, JSON.stringify(imgCloudData, null, 2));
        resolve();
      } catch (error) {
        console.error('Error writing sync data:', error.message || error);
        reject(error);
      }
    });
  }

  /**
   * @param {Object<string, Partial<CloudImageDescriptor>>} update
   * @param {number} [collectionIndex=0]
   */
  static edit(update, collectionIndex = 0) {
    let { cfg } = getCollection(collectionIndex);
    updateSyncData(cfg, (data) => {
      Object.keys(update).forEach((imgPath) => {
        if (Object.hasOwn(data, imgPath)) {
          Object.assign(data[imgPath], update[imgPath]);
        }
      });
    });
  }

  /**
   * @param {string[]} selection
   * @param {number} [collectionIndex=0]
   * @returns {Promise<SyncResult>}
   */
  static async fetch(selection, collectionIndex = 0) {
    let { cfg, connector } = getCollection(collectionIndex);
    let imgCloudData = getImgCloudData(cfg.syncDataPath);
    let remoteImages = selection.filter((imgPath) => {
      return Object.hasOwn(imgCloudData, imgPath) && !fs.existsSync(imgPath);
    });
    let result = {
      done: 0,
      failed: 0,
    };

    await Promise.all(remoteImages.map(async (imgPath) => {
      let { cdnId } = imgCloudData[imgPath];
      try {
        /** @type {ArrayBuffer} */
        let imgBytes;
        if (connector) {
          imgBytes = await connector.fetchBlob(cdnId, cfg);
        } else {
          imgBytes = await (await request(fillTpl(cfg.fetchUrlTemplate, {
            UID: cdnId,
            PROJECT: cfg.projectId,
          }), {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${cfg.apiKey}`,
            },
          })).arrayBuffer();
        }
        checkDir(imgPath);
        fs.writeFileSync(imgPath, Buffer.from(imgBytes));
        result.done++;
      } catch (error) {
        console.error(`[${cfg.name}] Error fetching image "${imgPath}":`, error.message || error);
        result.failed++;
      }
    }));

    return result;
  }

  /**
   * @param {string[]} selection
   * @param {number} [collectionIndex=0]
   * @returns {Promise<SyncResult>}
   */
  static async remove(selection, collectionIndex = 0) {
    let { cfg, connector } = getCollection(collectionIndex);
    let imgCloudData = getImgCloudData(cfg.syncDataPath);
    /** @type {string[]} */
    let removed = [];
    let images = selection.filter((imgPath) => {
      return Object.hasOwn(imgCloudData, imgPath);
    });

    await Promise.all(images.map(async (imgPath) => {
      let { cdnId, remoteId } = imgCloudData[imgPath];
      try {
        if (connector) {
          await connector.remove(remoteId || cdnId, cfg);
        } else {
          await request(fillTpl(cfg.removeUrlTemplate, {
            UID: cdnId,
            PROJECT: cfg.projectId,
          }), {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${cfg.apiKey}`,
            },
          }, [404]);
        }
        fs.rmSync(imgPath, {
          force: true,
        });
        removed.push(imgPath);
      } catch (error) {
        console.error(`[${cfg.name}] Error deleting image "${imgPath}":`, error.message || error);
      }
    }));

    if (removed.length) {
      updateSyncData(cfg, (data) => {
        removed.forEach((imgPath) => {
          delete data[imgPath];
        });
      });
    }

    return {
      done: removed.length,
      failed: images.length - removed.length,
    };
  }

  /**
   * @param {string} imgPath
   * @param {string} imgData - image data URL
   * @param {number} [collectionIndex=0]
   */
  static async saveImage(imgPath, imgData, collectionIndex = 0) {
    let { cfg } = getCollection(collectionIndex);
    if (!isInsideFolder(cfg.imgSrcFolder, imgPath)) {
      throw new Error(`The path is outside of the image folder: ${imgPath}`);
    }
    if (!imgData?.startsWith('data:image/')) {
      throw new Error('Only images can be saved');
    }
    if (Object.hasOwn(getImgCloudData(cfg.syncDataPath), imgPath)) {
      throw new Error(`${imgPath} is already in the collection. Delete it first to upload another version.`);
    }
    let imgBytes = await (await fetch(imgData)).arrayBuffer();
    checkDir(imgPath);
    fs.writeFileSync(imgPath, Buffer.from(imgBytes));
  }

}

export default FolderSync;
