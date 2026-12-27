import { runChange } from './changes.js';
import { createCollectionSchema, getImagesByPath } from './collectionInput.js';

export const EDIT_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

/** @param {'image' | 'video'} name */
export function createTextsSchema(name) {
  return createCollectionSchema({
    [`${name}s`]: {
      type: 'array',
      minItems: 1,
      maxItems: 200,
      items: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: `Path from cit_find_${name}s.`,
          },
          alt: {
            type: 'string',
            description: `Description of what the ${name === 'image' ? 'picture' : name} shows.`,
          },
          tags: {
            type: 'array',
            items: {
              type: 'string',
              pattern: '^[^,]*[^,\\s][^,]*$',
            },
            description: `All tags of the ${name}, without commas. An empty list removes the tags.`,
          },
        },
        required: ['path'],
        minProperties: 2,
        additionalProperties: false,
      },
    },
  }, [`${name}s`]);
}

/**
 * @param {CollectionId} collectionId
 * @param {{ path: string, alt?: string, tags?: string[] }[]} items
 */
export async function editTexts(collectionId, items) {
  getImagesByPath(items.map(({ path }) => path), collectionId);
  let update = Object.fromEntries(items.map(({ path, alt, tags }) => [path, {
    ...(alt !== undefined && {
      alt: alt.trim(),
    }),
    ...(tags && {
      tags: [...new Set(tags.map((tag) => tag.trim()))],
    }),
  }]));
  await runChange('EDIT', {
    update,
    collectionIndex: collectionId,
  });
  return {
    changed: Object.keys(update).length,
  };
}
