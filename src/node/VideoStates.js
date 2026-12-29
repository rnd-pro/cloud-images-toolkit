import { setTimeout as waitFor } from 'timers/promises';
import { getAspectRatio } from '../iso/getAspectRatio.js';
import { isOnOtherService } from '../iso/serviceConfig.js';
import { getBasePath } from '../iso/subtitleFiles.js';
import { Activity } from './Activity.js';
import { getErrorMessage } from './request.js';
import { SyncData } from './SyncData.js';
import { VideoCovers } from './VideoCovers.js';
import { VideoSubtitles } from './VideoSubtitles.js';

/** Pauses between the questions to the service, in milliseconds. A long video is processed for hours */
const FIRST_PAUSE = 5000;
const MAX_PAUSE = 60 * 1000;

/**
 * @param {CloudImageDescriptor} video
 * @returns {boolean} true if the service has to be asked about the video
 */
let isUnknown = ({ state, visibility }) => state === 'processing' || !visibility;

/**
 * @param {CloudImageDescriptor} video
 * @param {VideoInfo} info
 * @returns {CloudImageDescriptor}
 */
function withInfo({ state: oldState, error: oldError, posterUrl: oldPosterUrl, fileUrl: oldFileUrl, ...video }, info) {
  let { state, error, duration, width, height, visibility, posterUrl, fileUrl } = info;
  if (fileUrl === undefined && (video.service || oldFileUrl?.includes(video.cdnId))) {
    fileUrl = oldFileUrl;
  }
  return {
    ...video,
    ...(visibility && {
      visibility,
    }),
    ...(duration && {
      duration,
    }),
    ...(width && height && {
      width: String(width),
      height: String(height),
      aspectRatio: getAspectRatio(width, height),
    }),
    ...(posterUrl && {
      posterUrl,
    }),
    ...(fileUrl && {
      fileUrl,
    }),
    ...(state !== 'ready' && {
      state,
    }),
    ...(error && {
      error,
    }),
  };
}

/** Follows the videos of one collection while the service processes them */
export class VideoStates {

  /** @type {Collection} */
  #collection;
  /** @type {SyncData} */
  #syncData;
  /** @type {Activity} */
  #activity;
  /** @type {() => void} */
  #onChange;
  /** @type {VideoCovers} */
  #covers;
  /** @type {VideoSubtitles} */
  #subtitles;
  /** @type {ReturnType<typeof setTimeout>} */
  #subtitlesTimer;
  #isWatching = false;

  /**
   * @param {Collection} collection
   * @param {() => void} onChange
   */
  constructor(collection, onChange) {
    this.#collection = collection;
    this.#onChange = onChange;
    this.#syncData = SyncData.get(collection.cfg);
    this.#activity = Activity.get(collection.cfg);
    this.#covers = new VideoCovers(collection, onChange);
    this.#subtitles = new VideoSubtitles(collection, onChange);
  }

  /** @param {(video: CloudImageDescriptor) => boolean} filter */
  #findPaths(filter) {
    let videos = this.#syncData.read();
    return Object.keys(videos).filter((path) => filter(videos[path]));
  }

  /**
   * The connected service knows nothing about the videos of another one
   * @param {(video: CloudImageDescriptor) => boolean} filter
   */
  #findOwnPaths(filter) {
    return this.#findPaths((video) => filter(video) && !isOnOtherService(this.#collection.cfg, video));
  }

  /**
   * Gets the current data of the videos
   * @param {string[]} paths
   * @param {boolean} isFull - with the progress, only for the videos of the connected channel
   */
  async #update(paths, isFull) {
    let { cfg, videoConnector } = this.#collection;
    let videos = this.#syncData.read();
    let ids = new Map(paths.map((path) => [path, videos[path].cdnId]));
    let infos = await videoConnector.getInfo([...new Set(ids.values())], cfg, this.#activity.request, isFull);
    /** @type {Record<string, CloudImageDescriptor>} */
    let changed = {};
    ids.forEach((cdnId, path) => {
      let video = this.#syncData.read()[path];
      // Another version can be uploaded in the meantime
      if (video?.cdnId !== cdnId) {
        return;
      }
      let info = infos[cdnId] || (isFull ? /** @type {VideoInfo} */ ({
        state: 'failed',
        error: `${videoConnector.name} does not have this video`,
        visibility: video.visibility || 'private',
      }) : null);
      let newVideo = info && withInfo(video, info);
      if (newVideo && JSON.stringify(newVideo) !== JSON.stringify(video)) {
        changed[path] = newVideo;
      }
      if (info?.state === 'processing') {
        this.#activity.setProgress(path, info.progress);
      } else if (isFull && info) {
        this.#activity.finish(path);
        if (info.state === 'failed') {
          this.#activity.update(path, 'failed', info.error);
        }
      }
    });
    if (Object.keys(changed).length) {
      this.#syncData.update((data) => {
        Object.keys(changed).filter((path) => data[path]?.cdnId === changed[path].cdnId).forEach((path) => {
          // They can be changed during the request
          let { alt, tags, cover, subtitles } = data[path];
          data[path] = {
            ...changed[path],
            alt,
            tags,
            ...(cover && {
              cover,
            }),
            ...(subtitles && {
              subtitles,
            }),
          };
        });
      });
      this.#syncData.save();
      this.#onChange();
    }
  }

  /** The visibility can be changed on the website of the service */
  async refresh() {
    let paths = this.#findOwnPaths((video) => !isUnknown(video));
    if (paths.length) {
      await this.#update(paths, false);
    }
  }

  /** A new cover does not wait for the next question to the service */
  async sendCovers() {
    await this.#covers.send();
    this.watch();
  }

  /**
   * @param {string} imgPath
   * @returns {Record<string, VideoSubtitleInfo>} by language
   */
  getSubtitles(imgPath) {
    return this.#subtitles.get(imgPath);
  }

  /** For processes that do not watch the folder */
  readSubtitles() {
    return this.#subtitles.read();
  }

  /**
   * @param {string} imgPath
   * @returns {string[]} local files that belong only to this video
   */
  findSubtitleFiles(imgPath) {
    let isShared = this.#findPaths(() => true).some((path) => path !== imgPath && getBasePath(path) === getBasePath(imgPath));
    return isShared ? [] : Object.values(this.getSubtitles(imgPath)).map(({ path }) => path);
  }

  /**
   * @param {string} imgPath
   * @param {string} language
   */
  removeSubtitles(imgPath, language) {
    return this.#subtitles.remove(imgPath, language);
  }

  /**
   * Finds new and changed subtitle files and sends them
   * @param {Parameters<VideoSubtitles['send']>[0]} [options]
   * @returns {Promise<string[]>} errors
   */
  async sendSubtitles(options) {
    let { errors } = await this.#runSubtitles(options);
    this.watch();
    return errors;
  }

  /** The same without somebody who waits for the result */
  async checkSubtitles() {
    try {
      await this.sendSubtitles();
    } catch (error) {
      console.error(`🔴 [${this.#collection.cfg.name}] The subtitles are not checked:`, getErrorMessage(error));
    }
  }

  /** @param {Parameters<VideoSubtitles['send']>[0]} [options] */
  async #runSubtitles(options) {
    let result = await this.#subtitles.send(options);
    clearTimeout(this.#subtitlesTimer);
    if (result.pause) {
      this.#subtitlesTimer = setTimeout(() => this.checkSubtitles(), result.pause);
      this.#subtitlesTimer.unref();
    }
    return result;
  }

  /** Asks the service until all videos are processed and have their covers and subtitles. A call during the work changes nothing */
  async watch() {
    if (this.#isWatching) {
      return;
    }
    this.#isWatching = true;
    try {
      await this.#follow();
    } catch (error) {
      console.error(`🔴 [${this.#collection.cfg.name}] The videos are not checked:`, getErrorMessage(error));
    }
    this.#isWatching = false;
  }

  async #follow() {
    let pause = FIRST_PAUSE;
    while (true) {
      let tasks = new Map(this.#activity.tasks.filter(({ state }) => state !== 'done').map((task) => [task.imgPath, task]));
      // A new version that is being uploaded gets its own state later
      let paths = this.#findOwnPaths(isUnknown).filter((path) => tasks.get(path)?.type !== 'upload');
      let isStopped = !paths.length;
      let added = paths.filter((path) => tasks.get(path)?.state !== 'running');
      if (added.length) {
        this.#activity.add(added, 'process');
        pause = FIRST_PAUSE;
      }
      try {
        if (paths.length) {
          await this.#update(paths, true);
        }
      } catch (error) {
        let message = getErrorMessage(error);
        console.error(`🔴 [${this.#collection.cfg.name}] The state of the videos is unknown:`, message);
        paths.forEach((path) => this.#activity.update(path, error.isFinal ? 'failed' : 'running', message));
        isStopped = Boolean(error.isFinal);
      }
      let areCoversSent = await this.#covers.send();
      let { isDone } = await this.#runSubtitles();
      if (areCoversSent && isDone && isStopped) {
        break;
      }
      await waitFor(pause, null, {
        // `cit sync` ends after the uploads, the dashboard asks again later
        ref: false,
      });
      pause = Math.min(pause * 1.5, MAX_PAUSE);
    }
  }

}

export default VideoStates;
