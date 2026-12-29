/** Videos have the same data as images, and these fields */
declare type VideoFields = {
  /** Bytes */
  fileSize: number,
  /** Seconds */
  duration: number,
  visibility: VideoVisibility,
  /** The service has the file, but the video can not be played yet, or never. A ready video has no state */
  state: 'processing' | 'failed',
  /** Why the service can not process the file */
  error: string,
  cover: VideoCover,
  /** The picture that the service has made, not each video has it */
  posterUrl: string,
  /** The video as one MP4 file, only if the service gives it */
  fileUrl: string,
  /** By language, such as `en` or `pt-BR` */
  subtitles: Record<string, VideoSubtitle>,
  /** Only for the dashboard, it is not saved: how the file on this computer differs from the uploaded one */
  localFile: 'changed' | 'old' | 'none',
};

/** An image of the same collection that the video service shows before the playing */
declare type VideoCover = {
  /** It is found by this ID also after a new name or an edit */
  cdnId: string,
  /** Seconds, if it is a frame of the video */
  time?: number,
  /** ID of the video that it was sent to. A new video gets it after the processing */
  videoId?: string,
  /** Why the service does not have it */
  error?: string,
  /** Only for the dashboard, it is not saved */
  imgPath?: string,
};

/** Subtitles that the video service has got. Their file is next to the video */
declare type VideoSubtitle = {
  type: string,
  /** Content of the last sent file */
  sha256: string,
  /** ID of the video that it was sent to. A new video gets it after the processing */
  videoId: string,
  /** ID of the subtitles on the service */
  trackId?: string,
  /** Older contents. A file with one of them on another computer does not replace the new one */
  oldHashes?: string[],
  /** Why the service does not take the file */
  error?: string,
};

/** Subtitles of a video for the dashboard and for agents */
declare type VideoSubtitleInfo = {
  path: string,
  /** Content of the local file */
  sha256?: string,
  /**
   * How the file on this computer differs from the service: it is new, changed or old there, or there is no file.
   * With `missing` neither the file nor the current video has them
   */
  state?: 'waiting' | 'changed' | 'old' | 'none' | 'missing',
  error?: string,
  /** The service has some subtitles in this language for the current video */
  isAvailable: boolean,
};

/** A video as the dashboard and agents get it */
declare type VideoDescriptor = Omit<CloudImageDescriptor, 'subtitles'> & {
  subtitles: Record<string, VideoSubtitleInfo>,
};

declare type VideoVisibility = 'private' | 'unlisted' | 'public';

/** What the service knows about a video */
declare type VideoInfo = {
  state: 'processing' | 'ready' | 'failed',
  /** From 0 to 1 */
  progress?: number,
  error?: string,
  duration?: number,
  width?: number,
  height?: number,
  visibility?: VideoVisibility,
  posterUrl?: string,
  /** null if there is no file, without the field it is not known */
  fileUrl?: string | null,
};

declare type VideoAccount = {
  isConnected: boolean,
  /** The service knows this installation of CIT */
  canSignIn: boolean,
  /** Name of the channel or of the library */
  name?: string,
  /** What the user has to do before the sign-in, or why the last one does not work any more */
  error?: string,
};

declare type VideoUploadSource = {
  filePath: string,
  fileSize: number,
  sha256: string,
  title: string,
  alt: string,
  tags: string[],
  visibility: VideoVisibility,
  /** The previous video of a changed file, its texts are used for the new one */
  oldId?: string,
  onProgress: (progress: number) => void,
};

declare type VideoServiceType = 'youtube' | 'bunny' | 'cloudflare';

declare type VideoConfig = {
  /** A built-in service, or the path to an own module, such as `./my-video.js`. The module gets all values from here, also its own ones */
  service: VideoServiceType | (string & {}),
  srcFolder?: string,
  syncDataPath?: string,
  /** For YouTube it is the file of an OAuth client from Google Cloud, CIT adds the sign-in to it. For Bunny Stream it is the key of the library, for Cloudflare Stream an API token */
  apiKeyPath?: string,
  apiKeyEnv?: string,
  /** Only for Bunny Stream */
  libraryId?: string | number,
  /** Only for Bunny Stream, such as `my-zone.b-cdn.net` */
  host?: string,
  /** Only for Cloudflare Stream */
  accountId?: string,
  /** Only for Cloudflare Stream, such as `customer-1a2b3c.cloudflarestream.com` */
  customerSubdomain?: string,
  /** Another address of the API, for example of a proxy */
  apiUrl?: string,
};

/** All methods get the config of the videos, see `createVideoCollection.js` */
declare type VideoConnector = {
  name: string,
  /** Adds the public addresses to the config */
  applyDefaults: (cfg: CITConfig) => void,
  getAccount: (cfg: CITConfig, request: CdnRequest) => Promise<VideoAccount>,
  /** Not for services with a key. `result` is ready after the user has allowed the access at the address */
  signIn?: (cfg: CITConfig, request: CdnRequest) => Promise<{ url: string, result: Promise<void> }>,
  upload: (video: VideoUploadSource, cfg: CITConfig, request: CdnRequest) => Promise<CdnUploadResult>,
  /** Videos that the service does not have are not in the result. `isFull` adds the progress and the size of the picture */
  getInfo: (cdnIds: string[], cfg: CITConfig, request: CdnRequest, isFull: boolean) => Promise<Record<string, VideoInfo>>,
  /** Not for services where everybody with the address can watch a video, all videos are `unlisted` there. The values are in `iso/videoServices.js` */
  setVisibility?: (cdnId: string, visibility: VideoVisibility, cfg: CITConfig, request: CdnRequest) => Promise<void>,
  /** Services that take no images use the time of the frame. An error with `isRefused` means that the same cover will not be taken later either */
  setCover: (cdnId: string, cover: { readImage: () => Promise<Uint8Array>, time?: number, duration?: number }, cfg: CITConfig, request: CdnRequest) => Promise<void>,
  /**
   * Adds subtitles, or replaces the ones with this `trackId`. An error with `isRefused` is the same as for covers
   * @returns ID of the subtitles
   */
  setSubtitles: (cdnId: string, subtitles: { language: string, label: string, content: Uint8Array, trackId?: string }, cfg: CITConfig, request: CdnRequest) => Promise<string>,
  /** Subtitles that are already deleted are not an error */
  removeSubtitles: (trackId: string, cfg: CITConfig, request: CdnRequest) => Promise<void>,
  /** A video that is already deleted is not an error */
  remove: CdnConnector['remove'],
};

/**
 * The default export of the module in `video.service`. The methods get the config of the videos with the `apiKey` value.
 * The name is saved with the videos, so it has to stay the same
 */
declare type VideoModule = Pick<VideoConnector, 'name' | 'upload' | 'remove'> & Partial<Pick<VideoConnector, 'applyDefaults' | 'setVisibility' | 'setCover' | 'removeSubtitles'>> & {
  /** Without a state the video is ready. Videos that the service does not have are not in the result */
  getInfo: (cdnIds: string[], cfg: CITConfig, request: CdnRequest, isFull: boolean) => Promise<Record<string, Partial<VideoInfo>>>,
  /** Without an ID of the subtitles the ID of the video and the language are used */
  setSubtitles?: (...parameters: Parameters<VideoConnector['setSubtitles']>) => Promise<string | void>,
  getAccount?: (cfg: CITConfig, request: CdnRequest) => Promise<Partial<VideoAccount>>,
  /** What the user can choose, only with `setVisibility` */
  visibilities?: VideoVisibility[],
};
