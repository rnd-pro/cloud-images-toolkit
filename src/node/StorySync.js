import fs from 'fs';
import path from 'path';
import { COMMON_FILES, STORIES_FOLDER, STORY_FILE } from '../iso/storyFiles.js';
import { configs, getCollection } from './CFG.js';
import { getContentHash } from './files.js';
import { getDescriptorPath, readDescriptor, writeDescriptor } from './ImsSync.js';

/**
 * @param {string} storyPath - path of the file with the scenes
 * @returns {string[]} names of all files that belong to the story
 */
function getFileNames(storyPath) {
  return [...COMMON_FILES, ...readDescriptor(storyPath).scenes.map(({ id }) => String(id))];
}

/** Stories are folders in the folder of widgets */
export class StorySync {

  /**
   * @param {number} [collectionIndex=0]
   * @returns {Record<string, StoryFolder>} stories by the names of their folders
   */
  static getFolders(collectionIndex = 0) {
    let cfg = configs[collectionIndex];
    let folder = path.join(cfg?.imsDataFolder || '', STORIES_FOLDER);
    if (!cfg?.imsDataFolder || !fs.existsSync(folder)) {
      return {};
    }
    let ids = fs.readdirSync(folder).filter((id) => fs.existsSync(path.join(folder, id, `${STORY_FILE}.json`)));
    return Object.fromEntries(ids.map((id) => {
      let storyPath = getDescriptorPath(cfg, STORIES_FOLDER, id, STORY_FILE);
      /** @type {StoryFolder} */
      let story = {
        date: fs.statSync(storyPath).mtime.toISOString(),
      };
      try {
        let paths = getFileNames(storyPath).map((name) => /** @type {const} */ ([name, getDescriptorPath(cfg, STORIES_FOLDER, id, name)]));
        // The other files are made again at saving, so a story can be opened without them
        story.files = Object.fromEntries(paths.filter(([, filePath]) => fs.existsSync(filePath)).map(([name, filePath]) => [name, readDescriptor(filePath)]));
      } catch (err) {
        story.error = err.message;
      }
      return [id, story];
    }));
  }

  /**
   * @param {string} id
   * @param {number} [collectionIndex=0]
   * @returns {string} changes with the content of the story, empty for a new one
   */
  static getRevision(id, collectionIndex = 0) {
    let storyPath = getDescriptorPath(getCollection(collectionIndex).cfg, STORIES_FOLDER, id, STORY_FILE);
    return fs.existsSync(storyPath) ? getContentHash(fs.readFileSync(storyPath)).slice(0, 16) : '';
  }

  /**
   * @param {string} id
   * @param {Record<string, any>} files
   * @param {number} [collectionIndex=0]
   * @param {string} [revision] - of the story that these files replace, without it any story is replaced
   */
  static save(id, files, collectionIndex = 0, revision) {
    let { cfg } = getCollection(collectionIndex);
    if (revision !== undefined && revision !== StorySync.getRevision(id, collectionIndex)) {
      throw new Error(`The story "${id}" was changed in the meantime. Nothing is saved, read it again.`);
    }
    let { [STORY_FILE]: story, ...others } = files;
    let paths = Object.fromEntries(Object.keys(files).map((name) => [name, getDescriptorPath(cfg, STORIES_FOLDER, id, name)]));
    let oldNames = fs.existsSync(paths[STORY_FILE]) ? getFileNames(paths[STORY_FILE]) : [];
    for (let [name, data] of Object.entries(others)) {
      writeDescriptor(cfg, paths[name], data);
    }
    // The list of the scenes changes only when all its files are ready
    writeDescriptor(cfg, paths[STORY_FILE], story);
    let names = getFileNames(paths[STORY_FILE]);
    StorySync.#deleteFiles(cfg, id, oldNames.filter((name) => !names.includes(name)));
  }

  /**
   * @param {string} id
   * @param {number} [collectionIndex=0]
   */
  static delete(id, collectionIndex = 0) {
    let { cfg } = getCollection(collectionIndex);
    let storyPath = getDescriptorPath(cfg, STORIES_FOLDER, id, STORY_FILE);
    let names = COMMON_FILES;
    try {
      names = getFileNames(storyPath);
    } catch {
      // The scenes of a damaged story are not known, so their files stay
    }
    StorySync.#deleteFiles(cfg, id, names);
    let folder = path.dirname(storyPath);
    // It can have files that are not from CIT
    if (!fs.readdirSync(folder).length) {
      fs.rmdirSync(folder);
    }
  }

  /**
   * @param {CITConfig} cfg
   * @param {string} id
   * @param {string[]} names
   */
  static #deleteFiles(cfg, id, names) {
    names.forEach((name) => fs.rmSync(getDescriptorPath(cfg, STORIES_FOLDER, id, name), {
      force: true,
    }));
  }
}

export default StorySync;
