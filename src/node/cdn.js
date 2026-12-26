import { fillTpl } from '../iso/fillTpl.js';
import { request } from './request.js';

/** How many images of a collection are uploaded, downloaded or deleted at the same time */
export const CDN_REQUESTS_LIMIT = 4;

/**
 * Request for collections without a connector
 * @param {CITConfig} cfg
 * @param {string} urlTemplate
 * @param {string} cdnId
 * @param {RequestInit} init
 * @param {number[]} [allowedStatuses]
 * @returns {Promise<Response>}
 */
function requestByTemplate(cfg, urlTemplate, cdnId, init, allowedStatuses) {
  return request(fillTpl(urlTemplate, {
    UID: cdnId,
    PROJECT: cfg.projectId,
  }), {
    ...init,
    headers: {
      'Authorization': `Bearer ${cfg.apiKey}`,
    },
  }, allowedStatuses);
}

/**
 * @param {Collection} collection
 * @param {string} imgPath
 * @param {Uint8Array<ArrayBuffer>} imgBytes
 * @param {(cdnId: string) => boolean} isIdUsed
 * @returns {Promise<CdnUploadResult>}
 */
export async function uploadToCdn({ cfg, connector }, imgPath, imgBytes, isIdUsed) {
  let fileName = imgPath.split('/').pop();
  /** @type {CdnUploadResult} */
  let uploadResult;

  if (connector) {
    uploadResult = await connector.upload(imgBytes, fileName, cfg, imgPath, isIdUsed);
  } else {
    let formData = new FormData();
    formData.append('file', new File([imgBytes], fileName));
    formData.append('metadata', JSON.stringify({
      localPath: imgPath,
    }));
    let response = await (await requestByTemplate(cfg, cfg.uploadUrlTemplate, '', {
      method: 'POST',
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
  return uploadResult;
}

/**
 * @param {Collection} collection
 * @param {string} cdnId
 * @returns {Promise<ArrayBuffer>}
 */
export async function downloadFromCdn({ cfg, connector }, cdnId) {
  if (connector) {
    return connector.fetchBlob(cdnId, cfg);
  }
  return (await requestByTemplate(cfg, cfg.fetchUrlTemplate, cdnId, {
    method: 'GET',
  })).arrayBuffer();
}

/**
 * @param {Collection} collection
 * @param {CdnImageVersion} version
 */
export async function removeFromCdn({ cfg, connector }, { cdnId, remoteId }) {
  if (connector) {
    await connector.remove(remoteId || cdnId, cfg);
    return;
  }
  await requestByTemplate(cfg, cfg.removeUrlTemplate, cdnId, {
    method: 'DELETE',
  }, [404]);
}
