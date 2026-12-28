import { getCollection } from '../CFG.js';
import { getVersions } from '../imageVersions.js';
import { runChange } from './changes.js';
import { createCollectionSchema, getImagesByPath, getLocalSelection } from './collectionInput.js';
import { getEditNames, getPreviewContent, PREVIEW_WIDTH } from './getPreview.js';

const MAX_PREVIEWS = 10;

const PATH_PROPERTY = {
  type: 'string',
  description: 'Path of one image from cit_find_images.',
};

/** @type {Record<string, McpTool>} */
export const VERSION_TOOLS = {
  cit_image_versions: {
    description: `Show the current and the old versions of an image, with previews of the first ${MAX_PREVIEWS}. The current one is first. "edits" are changes that were made in the image editor of the dashboard, "editedFrom" is the version that they were made from.`,
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      path: PATH_PROPERTY,
    }, ['path']),
    run: async ({ collection, path }) => {
      let { cfg } = getCollection(collection);
      let [[, image]] = getImagesByPath([path], collection);
      let contents = await Promise.all(getVersions(image).map(async (version, index) => {
        let info = {
          version: version.cdnId,
          isCurrent: !index,
          uploadDate: version.uploadDate,
          width: version.width,
          height: version.height,
          edits: getEditNames(version.edits),
          editedFrom: version.edits?.source,
        };
        return index < MAX_PREVIEWS ? getPreviewContent(cfg, {
          ...image,
          ...version,
        }, PREVIEW_WIDTH, info) : [
          /** @type {McpContent} */ ({
            type: 'text',
            text: JSON.stringify(info),
          }),
        ];
      }));
      return contents.flat();
    },
  },

  cit_restore_version: {
    description: 'Make an old version of an image current again. The current version becomes an old one, so this can be undone in the same way. Description and tags stay, a local file gets the content of the version. Pages with the old code do not change, so get the code again.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: createCollectionSchema({
      path: PATH_PROPERTY,
      version: {
        type: 'string',
        description: 'Version from cit_image_versions.',
      },
    }, ['path', 'version']),
    run: async ({ collection, path, version }) => {
      let [imgPath] = getLocalSelection([path], collection);
      let [[, image]] = getImagesByPath([imgPath], collection);
      if (version !== image.cdnId) {
        if (!image.oldVersions?.some(({ cdnId }) => cdnId === version)) {
          throw new Error(`The image has no such version: ${version}. Use the versions from cit_image_versions.`);
        }
        let { hasLocalChanges } = await runChange('RESTORE_VERSION', {
          imgPath,
          cdnId: version,
          collectionIndex: collection,
        });
        if (hasLocalChanges) {
          throw new Error(`Nothing is changed. The local file ${imgPath} has changes that are not uploaded, and they would be lost. Upload them first with cit_sync, or ask the user.`);
        }
      }
      return {
        path: imgPath,
        version,
        previousVersion: image.cdnId,
      };
    },
  },
};

export default VERSION_TOOLS;
