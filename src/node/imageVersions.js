/**
 * @param {CdnImageVersion} image
 * @returns {CdnImageVersion}
 */
export function getCurrentVersion({ cdnId, remoteId, service, uploadDate, sha256, width, height, edits, posterUrl }) {
  return {
    cdnId,
    ...(remoteId && {
      remoteId,
    }),
    ...(service && {
      service,
    }),
    uploadDate,
    ...(sha256 && {
      sha256,
    }),
    ...(width && height && {
      width,
      height,
    }),
    ...(edits && {
      edits,
    }),
    ...(posterUrl && {
      posterUrl,
    }),
  };
}

/**
 * @param {CloudImageDescriptor} image
 * @returns {CdnImageVersion[]} the current CDN copy and the old ones
 */
export function getVersions(image) {
  return [
    getCurrentVersion(image),
    ...(image.oldVersions || []),
  ];
}

/**
 * @param {CloudImageDescriptor[]} images
 * @returns {Set<string>}
 */
export function getUsedIds(images) {
  return new Set(images.flatMap(getVersions).map(({ cdnId }) => cdnId));
}

/**
 * @param {CloudImageDescriptor} image
 * @param {string} sha256
 * @returns {boolean}
 */
export function isOldVersion(image, sha256) {
  return image.sha256 !== sha256 && !!image.oldVersions?.some((version) => version.sha256 === sha256);
}

/**
 * @param {CloudImageDescriptor[]} images
 * @param {string} sha256
 * @param {string[]} [missingIds] - IDs of the copies that the CDN does not have any more
 * @returns {CdnImageVersion | undefined}
 */
export function findVersion(images, sha256, missingIds = []) {
  return images.flatMap(getVersions).find((version) => version.sha256 === sha256 && !missingIds.includes(version.cdnId));
}

/**
 * Without the version that was edited, the edits can not be changed any more
 * @param {CloudImageDescriptor} image
 * @returns {CloudImageDescriptor}
 */
function withoutLostEdits(image) {
  let ids = getUsedIds([image]);
  /**
   * @template {{ edits?: ImageEdits }} T
   * @param {T} version
   * @returns {T}
   */
  let clean = (version) => {
    if (!version.edits || ids.has(version.edits.source)) {
      return version;
    }
    let { edits, ...rest } = version;
    return /** @type {T} */ (rest);
  };
  return clean({
    ...image,
    ...(image.oldVersions && {
      oldVersions: image.oldVersions.map(clean),
    }),
  });
}

/**
 * Switches an image to another CDN copy, the previous copy stays in the list of old versions.
 * Description, tags and unknown fields are kept
 * @param {CloudImageDescriptor} image
 * @param {CdnImageVersion} version
 * @returns {CloudImageDescriptor}
 */
export function setVersion(image, version) {
  let { remoteId, sha256, edits, oldVersions, ...rest } = image;
  let previousVersions = getVersions(image).filter(({ cdnId }) => cdnId && cdnId !== version.cdnId);
  return withoutLostEdits({
    ...rest,
    // The same content can be uploaded again
    ...(edits && sha256 && sha256 === version.sha256 && {
      edits,
    }),
    ...version,
    ...(previousVersions.length && {
      oldVersions: previousVersions,
    }),
  });
}

/**
 * @param {CloudImageDescriptor} image
 * @param {string[]} cdnIds - old versions that are not needed any more
 * @returns {CloudImageDescriptor}
 */
export function withoutVersions(image, cdnIds) {
  let { oldVersions = [], ...rest } = image;
  let versions = oldVersions.filter(({ cdnId }) => !cdnIds.includes(cdnId));
  return withoutLostEdits({
    ...rest,
    ...(versions.length && {
      oldVersions: versions,
    }),
  });
}
