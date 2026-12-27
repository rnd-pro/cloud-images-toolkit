import { findImages } from '../../iso/findImages.js';
import { getSrcFolder } from '../../iso/getSrcFolder.js';
import { getCollection } from '../CFG.js';
import { FolderSync } from '../FolderSync.js';
import { createCollectionSchema, getFolderPath } from './collectionInput.js';

const DEFAULT_PAGE_SIZE = 50;

/** @param {'images' | 'videos'} name */
export function createFindSchema(name) {
  return createCollectionSchema({
    query: {
      type: 'string',
      description: 'Words in any order, such as "red car". Parts of words match too.',
    },
    folder: {
      type: 'string',
      description: 'Folder path from cit_overview. Subfolders are included.',
    },
    tag: {
      type: 'string',
      description: 'A complete tag, such as "nature".',
    },
    withoutDescription: {
      type: 'boolean',
      description: `Only ${name} that have no description yet.`,
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 200,
      description: `Default: ${DEFAULT_PAGE_SIZE}.`,
    },
    offset: {
      type: 'integer',
      minimum: 0,
    },
  });
}

/**
 * @param {CollectionId} collectionId
 * @param {any} input - by the schema
 * @returns {{ total: number, paths: string[], nextOffset?: number }}
 */
export function findItems(collectionId, { folder, limit = DEFAULT_PAGE_SIZE, offset = 0, tag, query, withoutDescription }) {
  let { cfg } = getCollection(collectionId);
  let paths = findImages(FolderSync.getImages(collectionId), {
    query,
    withoutDescription,
    tags: tag ? [tag] : [],
    srcFolder: getSrcFolder(cfg),
    folder: getFolderPath(cfg, folder),
  });
  let end = offset + limit;
  return {
    total: paths.length,
    paths: paths.slice(offset, end),
    ...(end < paths.length && {
      nextOffset: end,
    }),
  };
}
