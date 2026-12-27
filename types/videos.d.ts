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
};

declare type VideoAccount = {
  isConnected: boolean,
  /** The service knows this installation of CIT */
  canSignIn: boolean,
  /** Name of the channel */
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

declare type VideoConfig = {
  service: 'youtube',
  srcFolder?: string,
  syncDataPath?: string,
  /** For YouTube it is the file of an OAuth client from Google Cloud, CIT adds the sign-in to it */
  apiKeyPath?: string,
  apiKeyEnv?: string,
  /** Another address of the API, for example of a proxy */
  apiUrl?: string,
};

/** All methods get the config of the videos, see `createVideoCollection.js` */
declare type VideoConnector = {
  name: string,
  /** Adds the public addresses to the config */
  applyDefaults: (cfg: CITConfig) => void,
  getAccount: (cfg: CITConfig, request: CdnRequest) => Promise<VideoAccount>,
  /** `result` is ready after the user has allowed the access at the address */
  signIn: (cfg: CITConfig, request: CdnRequest) => Promise<{ url: string, result: Promise<void> }>,
  upload: (video: VideoUploadSource, cfg: CITConfig, request: CdnRequest) => Promise<CdnUploadResult>,
  /** Videos that the service does not have are not in the result. `isFull` adds the progress and the size of the picture */
  getInfo: (cdnIds: string[], cfg: CITConfig, request: CdnRequest, isFull: boolean) => Promise<Record<string, VideoInfo>>,
  setVisibility: (cdnId: string, visibility: VideoVisibility, cfg: CITConfig, request: CdnRequest) => Promise<void>,
  /** An error with `isRefused` means that the same cover will not be taken later either */
  setCover: (cdnId: string, imgBytes: Uint8Array, cfg: CITConfig, request: CdnRequest) => Promise<void>,
  /** A video that is already deleted is not an error */
  remove: CdnConnector['remove'],
};
