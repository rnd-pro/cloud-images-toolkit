import fs from 'fs';
import { getLanguageName } from '../iso/getLanguageName.js';
import { parseSubtitles } from '../iso/parseSubtitles.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { getBasePath, getSubtitlePath, parseSubtitlePath, SUBTITLE_TYPES } from '../iso/subtitleFiles.js';
import { Activity } from './Activity.js';
import { findFiles, getContentHash, getFileHash } from './files.js';
import { getErrorMessage } from './request.js';
import { SyncData } from './SyncData.js';

/** A text can be saved many times while somebody works on it, and each upload costs a part of the daily limit */
const CHANGE_DELAY = 60 * 1000;

/** @type {(VideoSubtitleInfo['state'])[]} */
const SENT_STATES = [
  'waiting',
  'changed',
];

/**
 * @typedef {Object} SubtitleFile
 * @property {string} path
 * @property {string} type
 * @property {string} sha256
 * @property {number} time - of the last change
 */

/** Sends the subtitle files next to the videos of one collection to the video service, one after another */
export class VideoSubtitles {

  /** @type {Collection} */
  #collection;
  /** @type {SyncData} */
  #syncData;
  /** @type {() => void} */
  #onChange;
  /** @type {Promise<any>} */
  #queue = Promise.resolve();
  /**
   * Local files found by the last check: by the path of the video without its extension, and by language
   * @type {Map<string, Record<string, SubtitleFile>>}
   */
  #files = new Map();
  /**
   * Files that are changed while CIT is running, so an old text in them is what the user wants
   * @type {Set<string>}
   */
  #editedPaths = new Set();
  /**
   * Errors that can be gone at the next attempt, by path
   * @type {Map<string, string>}
   */
  #errors = new Map();

  /**
   * @param {Collection} collection
   * @param {() => void} onChange
   */
  constructor(collection, onChange) {
    this.#collection = collection;
    this.#onChange = onChange;
    this.#syncData = SyncData.get(collection.cfg);
  }

  /**
   * Subtitles of a video on this computer and on the service
   * @param {string} imgPath
   * @returns {Record<string, VideoSubtitleInfo>} by language
   */
  get(imgPath) {
    let { cdnId, subtitles = {} } = this.#syncData.read()[imgPath] || {};
    let files = this.#files.get(getBasePath(imgPath)) || {};
    // A refused file that is deleted leaves nothing
    let savedLanguages = Object.keys(subtitles).filter((language) => !subtitles[language].error || subtitles[language].trackId);
    let languages = [...new Set([...savedLanguages, ...Object.keys(files)])].sort();
    return Object.fromEntries(languages.map((language) => {
      let file = files[language];
      let subtitle = subtitles[language];
      let path = file?.path || getSubtitlePath(imgPath, language, subtitle.type);
      let state = this.#getState(cdnId, subtitle, file);
      return [language, {
        path,
        sha256: file?.sha256,
        state,
        // The service has refused the previous content, not the changed one
        error: this.#errors.get(path) || (state ? undefined : subtitle.error),
        isAvailable: subtitle?.videoId === cdnId && Boolean(subtitle.trackId),
      }];
    }));
  }

  /**
   * @param {string} cdnId - of the video
   * @param {VideoSubtitle} [subtitle] - what the service has
   * @param {SubtitleFile} [file]
   * @returns {VideoSubtitleInfo['state']}
   */
  #getState(cdnId, subtitle, file) {
    let isSent = subtitle?.videoId === cdnId;
    if (!file) {
      return isSent ? 'none' : 'missing';
    }
    if (subtitle?.oldHashes?.includes(file.sha256) && !this.#editedPaths.has(file.path)) {
      return 'old';
    }
    if (!isSent) {
      return 'waiting';
    }
    return subtitle.sha256 === file.sha256 ? undefined : 'changed';
  }

  async #findFiles() {
    let { imgSrcFolder } = this.#collection.cfg;
    let paths = fs.existsSync(imgSrcFolder) ? findFiles(imgSrcFolder, SUBTITLE_TYPES) : [];
    /** @type {Map<string, Record<string, SubtitleFile>>} */
    let files = new Map();
    for (let path of paths.sort()) {
      let name = parseSubtitlePath(path);
      if (!name) {
        continue;
      }
      try {
        let sha256 = await getFileHash(path);
        files.set(name.basePath, {
          ...files.get(name.basePath),
          [name.language]: {
            path,
            type: name.type,
            sha256,
            time: fs.statSync(path).mtimeMs,
          },
        });
        let oldHash = this.#files.get(name.basePath)?.[name.language]?.sha256;
        if (oldHash && oldHash !== sha256) {
          this.#editedPaths.add(path);
        }
      } catch (error) {
        // The file can be deleted in the meantime
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
    let isChanged = JSON.stringify([...files]) !== JSON.stringify([...this.#files]);
    this.#files = files;
    if (isChanged) {
      this.#onChange();
    }
  }

  /**
   * Finds the local files without sending them
   * @returns {Promise<void>}
   */
  read() {
    let result = this.#queue.catch(() => {}).then(() => this.#findFiles());
    this.#queue = result;
    return result;
  }

  /**
   * Sends new files, and changed ones after a pause
   * @param {{ isForced?: boolean, retryPath?: string }} [options] - `isForced`: without the pause, `retryPath`: a video, its refused files are sent once more
   * @returns {Promise<{ isDone: boolean, errors: string[], pause: number }>} not done: some files have to be sent again later.
   * `pause`: milliseconds before the next changed file can be sent
   */
  send(options = {}) {
    let result = this.#queue.catch(() => {}).then(() => this.#sendAll(options));
    this.#queue = result;
    return result;
  }

  /** @param {{ isForced?: boolean, retryPath?: string }} options */
  async #sendAll({ isForced, retryPath }) {
    await this.#findFiles();
    let videos = this.#syncData.read();
    let result = {
      isDone: true,
      /** @type {string[]} */
      errors: [],
      pause: 0,
    };
    let isReady = (/** @type {CloudImageDescriptor} */ video) => video.cdnId && !video.state && !isOnOtherService(this.#collection.cfg, video);
    for (let imgPath of Object.keys(videos).filter((path) => isReady(videos[path]))) {
      for (let [language, { state, path, error: oldError }] of Object.entries(this.get(imgPath))) {
        let isRefused = !state && Boolean(oldError);
        if (!SENT_STATES.includes(state) && !(isRefused && imgPath === retryPath)) {
          continue;
        }
        let { time } = this.#files.get(getBasePath(imgPath))[language];
        let pause = state === 'changed' && !isForced ? Math.min(CHANGE_DELAY, time + CHANGE_DELAY - Date.now()) : 0;
        if (pause > 0) {
          result.pause = Math.min(pause, result.pause || pause);
          continue;
        }
        let error = await this.#sendOne(imgPath, language);
        if (error) {
          result.errors.push(`${path}: ${getErrorMessage(error)}`);
          result.isDone &&= Boolean(error.isFinal);
        }
      }
    }
    return result;
  }

  /**
   * @param {string} imgPath
   * @param {string} language
   * @returns {Promise<(Error & { isFinal?: boolean, isRefused?: boolean }) | null>}
   */
  async #sendOne(imgPath, language) {
    let { cfg, videoConnector } = this.#collection;
    let { path, type } = this.#files.get(getBasePath(imgPath))[language];
    let videos = this.#syncData.read();
    let { cdnId, subtitles } = videos[imgPath] || {};
    if (!cdnId || !fs.existsSync(path)) {
      return null;
    }
    let content = fs.readFileSync(path);
    let sha256 = getContentHash(content);
    let old = subtitles?.[language];
    // Copies of a file have one video, and it has one track for a language
    let trackId = Object.values(videos).map((video) => video.subtitles?.[language]).find((subtitle) => {
      return subtitle?.videoId === cdnId && subtitle.trackId;
    })?.trackId;
    /** @type {(Error & { isFinal?: boolean, isRefused?: boolean }) | null} */
    let error = null;
    try {
      if (!parseSubtitles(content.toString()).length) {
        throw Object.assign(new Error('The file has no texts with times'), {
          isFinal: true,
          isRefused: true,
        });
      }
      trackId = await videoConnector.setSubtitles(cdnId, {
        language,
        label: getLanguageName(language),
        content,
        trackId,
      }, cfg, Activity.get(cfg).request);
    } catch (reason) {
      error = reason;
      console.error(`🔴 [${cfg.name}] Subtitles are not sent, "${path}":`, getErrorMessage(error));
    }
    if (error && !error.isRefused) {
      this.#errors.set(path, getErrorMessage(error));
      this.#onChange();
      return error;
    }
    this.#errors.delete(path);
    this.#editedPaths.delete(path);
    let oldHashes = [...new Set([...old?.oldHashes || [], old?.sha256])].filter((hash) => hash && hash !== sha256);
    this.#save(imgPath, cdnId, language, {
      type,
      sha256,
      videoId: cdnId,
      ...(trackId && {
        trackId,
      }),
      ...(oldHashes.length && {
        oldHashes,
      }),
      ...(error && {
        error: getErrorMessage(error),
      }),
    });
    return error;
  }

  /**
   * @param {string} imgPath
   * @param {string} cdnId - of the video that has got the subtitles
   * @param {string} language
   * @param {VideoSubtitle | null} subtitle - null after the deletion
   */
  #save(imgPath, cdnId, language, subtitle) {
    this.#syncData.update((data) => {
      if (data[imgPath]?.cdnId !== cdnId) {
        return;
      }
      let { subtitles, ...video } = data[imgPath];
      let { [language]: old, ...others } = subtitles || {};
      let newSubtitles = {
        ...others,
        ...(subtitle && {
          [language]: subtitle,
        }),
      };
      data[imgPath] = {
        ...video,
        ...(Object.keys(newSubtitles).length && {
          subtitles: newSubtitles,
        }),
      };
    });
    this.#syncData.save();
    this.#onChange();
  }

  /**
   * Deletes the subtitles from the service and from this computer
   * @param {string} imgPath
   * @param {string} language
   * @returns {Promise<void>}
   */
  remove(imgPath, language) {
    let result = this.#queue.catch(() => {}).then(async () => {
      let { cfg, videoConnector } = this.#collection;
      let { cdnId, service, subtitles } = this.#syncData.read()[imgPath] || {};
      let { trackId, videoId } = subtitles?.[language] || {};
      let isOther = isOnOtherService(cfg, {
        cdnId,
        service,
      });
      if (trackId && videoId === cdnId && !isOther) {
        await videoConnector.removeSubtitles(trackId, cfg, Activity.get(cfg).request);
      }
      SUBTITLE_TYPES.map((type) => getSubtitlePath(imgPath, language, type)).concat(this.get(imgPath)[language]?.path || []).forEach((path) => {
        fs.rmSync(path, {
          force: true,
        });
        this.#errors.delete(path);
      });
      await this.#findFiles();
      this.#save(imgPath, cdnId, language, null);
    });
    this.#queue = result;
    return result;
  }

}

export default VideoSubtitles;
