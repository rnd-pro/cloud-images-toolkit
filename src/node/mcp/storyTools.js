import { countLinks } from '../../iso/editStory.js';
import { createId, createStoryFiles, getStoryCode, STORY_FILE } from '../../iso/storyFiles.js';
import { getStoryProblems } from '../../iso/storyProblems.js';
import { getCollection } from '../CFG.js';
import { ImsSync } from '../ImsSync.js';
import { StorySync } from '../StorySync.js';
import { checkDeletionAllowed, runChange } from './changes.js';
import { createCollectionSchema } from './collectionInput.js';
import { createStory, getSpotInfo, SCENES_PROPERTY } from './storyInput.js';

const ID_PROPERTY = {
  type: 'string',
  description: 'ID of a story from the list.',
};

/**
 * @param {string} id
 * @param {number} [collection]
 */
function getStoryFolder(id, collection) {
  let folders = StorySync.getFolders(collection);
  if (!Object.hasOwn(folders, id)) {
    throw new Error(`There is no story with this ID: ${id}`);
  }
  if (folders[id].error) {
    throw new Error(`The story is damaged: ${folders[id].error}`);
  }
  return folders[id];
}

/**
 * What the agent needs after reading and saving
 * @param {string} id
 * @param {Story} story
 * @param {Record<string, WidgetFile>} widgets
 * @param {number} [collection]
 */
function getStoryState(id, story, widgets, collection) {
  let { imsUrlTemplate } = getCollection(collection).cfg;
  return {
    id,
    revision: StorySync.getRevision(id, collection),
    problems: getStoryProblems(story, widgets).map(({ sceneId, spotId, text }) => ({
      scene: sceneId,
      spot: spotId,
      text,
    })),
    code: imsUrlTemplate ? getStoryCode(id, imsUrlTemplate) : null,
  };
}

/** @type {Record<string, McpTool>} */
export const STORY_TOOLS = {
  cit_stories: {
    description: 'List the interactive stories of a collection, or get one of them. A story has scenes, each scene is a saved widget, and hotspots on its picture open the other scenes. The answer for one story has its scenes with their hotspots, its problems, the HTML code, and the "revision" for cit_save_story. "code" is null if the project has no public address for widgets yet.',
    annotations: {
      readOnlyHint: true,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      id: ID_PROPERTY,
    }),
    run: async ({ collection, id }) => {
      let widgets = ImsSync.getFiles(collection);
      if (id === undefined) {
        return {
          stories: Object.entries(StorySync.getFolders(collection)).map(([key, { date, files, error }]) => ({
            id: key,
            saved: date,
            ...error ? {
              error,
            } : {
              name: files[STORY_FILE].name,
              scenes: files[STORY_FILE].scenes.length,
              links: countLinks(files[STORY_FILE]),
              problems: getStoryProblems(files[STORY_FILE], widgets).length,
            },
          })),
        };
      }
      /** @type {Story} */
      let story = getStoryFolder(id, collection).files[STORY_FILE];
      return {
        ...getStoryState(id, story, widgets, collection),
        name: story.name,
        scenes: story.scenes.map(({ spots, ...scene }) => ({
          ...scene,
          type: widgets[scene.widget]?.data?.imsType ?? null,
          spots: spots.map(getSpotInfo),
        })),
      };
    },
  },

  cit_save_story: {
    description: `Create an interactive story from saved widgets, or change a saved one. Web pages that already have the story get the change after the next publishing of the project.
To change a story, read it with cit_stories, and send its "id", its "revision" and all its scenes and hotspots: what you leave out is removed. If someone changed the story after you had read it, nothing is saved.
Look at the pictures of the widgets before you place hotspots: cit_widgets has their images, cit_view_images shows them. A hotspot without a place is allowed, it waits in the middle of the picture until the user moves it, for example in a 3D model.
The answer has the problems of the story. They do not stop the saving.`,
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      id: {
        ...ID_PROPERTY,
        description: 'Only for a saved story. A new one gets its ID from the name.',
      },
      revision: {
        type: 'string',
        description: 'Only for a saved story, from the last cit_stories or cit_save_story.',
      },
      name: {
        type: 'string',
        minLength: 1,
      },
      scenes: SCENES_PROPERTY,
    }, ['name', 'scenes']),
    run: async ({ collection, id, revision = '', name, scenes }) => {
      if (id !== undefined && !revision) {
        throw new Error('Read the story with cit_stories first, and send its "revision".');
      }
      let { imsUrlTemplate } = getCollection(collection).cfg;
      let widgets = ImsSync.getFiles(collection);
      let story = createStory({
        name,
        scenes,
      }, {
        widgets,
        oldStory: id === undefined ? undefined : getStoryFolder(id, collection).files[STORY_FILE],
      });
      let storyId = id ?? createId(name, Object.keys(StorySync.getFolders(collection)), 'story');
      await runChange('SAVE_STORY', {
        id: storyId,
        files: createStoryFiles(story, storyId, {
          imsUrlTemplate,
          widgets,
        }),
        revision,
        collectionIndex: collection,
      });
      return getStoryState(storyId, story, widgets, collection);
    },
  },
};

/** @type {Record<string, McpTool>} */
export const STORY_DELETE_TOOLS = {
  cit_delete_story: {
    description: 'Delete a saved story. Its widgets stay. Web pages that use this story break, so check them first.',
    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: createCollectionSchema({
      id: ID_PROPERTY,
    }, ['id']),
    run: async ({ collection, id }) => {
      checkDeletionAllowed(collection);
      if (!Object.hasOwn(StorySync.getFolders(collection), id)) {
        throw new Error(`There is no story with this ID: ${id}`);
      }
      await runChange('DELETE_STORY', {
        id,
        collectionIndex: collection,
      });
      return {
        deleted: id,
      };
    },
  },
};
