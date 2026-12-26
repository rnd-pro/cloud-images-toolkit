/**
 * @param {CdnImageVersion} image
 * @returns {CdnImageVersion}
 */
export function getCurrentVersion({ cdnId, remoteId, uploadDate, sha256 }) {
  return {
    cdnId,
    ...(remoteId && {
      remoteId,
    }),
    uploadDate,
    ...(sha256 && {
      sha256,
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
 * @returns {CdnImageVersion | undefined}
 */
export function findVersion(images, sha256) {
  return images.flatMap(getVersions).find((version) => version.sha256 === sha256);
}

/**
 * Switches an image to another CDN copy, the previous copy stays in the list of old versions.
 * Description, tags and unknown fields are kept
 * @param {CloudImageDescriptor} image
 * @param {CdnImageVersion} version
 * @returns {CloudImageDescriptor}
 */
export function setVersion(image, version) {
  let { remoteId, oldVersions, ...rest } = image;
  let previousVersions = getVersions(image).filter(({ cdnId }) => cdnId && cdnId !== version.cdnId);
  return {
    ...rest,
    ...version,
    ...(previousVersions.length && {
      oldVersions: previousVersions,
    }),
  };
}
