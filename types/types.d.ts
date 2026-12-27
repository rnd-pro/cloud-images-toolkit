declare type CloudImageDescriptor = {
  cdnId: string,
  /** ID for the CDN API, if it differs from the one in image URLs */
  remoteId?: string,
  uploadDate: string,
  /** Hash of the uploaded file. Images uploaded by CIT 1.x get it when there is a local file */
  sha256?: string,
  /** Previous CDN copies of a changed image, published pages can still use them */
  oldVersions?: CdnImageVersion[],
  /** The current version is made from another one in the dashboard */
  edits?: ImageEdits,
  imageName: string,
  alt: string,
  tags?: string[],
  width: string,
  height: string,
  aspectRatio: string,
  srcFormat: string,
} & Partial<VideoFields>;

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
  /** Only for the dashboard, it is not saved: how the file on this computer differs from the uploaded one */
  localFile: 'changed' | 'old' | 'none',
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
  /** A video that is already deleted is not an error */
  remove: CdnConnector['remove'],
};

declare type CdnType = 'cloudflare' | 'cloudinary' | 'imagekit' | 'bunny';

declare type CdnUploadResult = {
  cdnId: string,
  remoteId?: string,
  uploadDate?: string,
};

declare type CdnImageVersion = CdnUploadResult & {
  uploadDate: string,
  sha256?: string,
  width?: string,
  height?: string,
  edits?: ImageEdits,
};

/**
 * Center and size of a crop in the turned picture, 1 is the whole side.
 * The straightening makes the visible frame smaller, so this one can be too large for it
 */
declare type ImageCrop = {
  x: number,
  y: number,
  width: number,
  height: number,
};

/** From -100 to 100, sharpness and blur from 0. Zeros are not saved */
declare type ImageLight = {
  brightness?: number,
  contrast?: number,
  highlights?: number,
  shadows?: number,
  warmth?: number,
  saturation?: number,
  sharpness?: number,
  blur?: number,
};

/** A watermark: a text or a picture. Sizes and distances are in percent of the width of the result */
declare type ImageMark = {
  text?: string,
  font?: 'sans' | 'serif' | 'mono',
  color?: string,
  /** CDN ID of the picture */
  cdnId?: string,
  /** Width of a picture, height of a text */
  size: number,
  opacity: number,
  /** The mark keeps the distance to this side: -1 is left or top, 1 is right or bottom, 0 is the middle */
  sideX: number,
  sideY: number,
  x: number,
  y: number,
  /** It covers the whole result, with the same gap in both directions */
  isRepeated?: boolean,
  gap?: number,
  /** Degrees to the right */
  angle?: number,
};

/** Settings of the image editor. Default values are not saved */
declare type ImageEdits = {
  /** CDN ID of the version that is edited */
  source: string,
  isMirrored?: boolean,
  /** Turns by 90 degrees to the right, after the mirroring */
  turns?: number,
  /** Degrees to the right */
  angle?: number,
  crop?: ImageCrop,
  /** Proportions that the crop keeps, such as "16:9" */
  ratio?: string,
  light?: ImageLight,
  mark?: ImageMark,
  /** From 1 to 100, for formats that lose details */
  quality?: number,
};

declare type SyncResult = {
  done: number,
  failed: number,
  /** Path and reason for each failed image */
  errors: string[],
};

/** A video service processes a video after the upload */
declare type ActivityType = 'upload' | 'download' | 'delete' | 'process';

declare type ActivityState = 'waiting' | 'running' | 'done' | 'failed';

/** The last work with a file. An image that is not uploaded yet is known only from here */
declare type ActivityTask = {
  imgPath: string,
  type: ActivityType,
  state: ActivityState,
  /** When the work was planned */
  time: number,
  /** Reason of the last failure. A task with it can still wait for the next attempt */
  error?: string,
  /** From 0 to 1, for the work with large files */
  progress?: number,
};

/** Changes since the previous message */
declare type ActivityUpdate = {
  tasks: ActivityTask[],
  /** Paths of the tasks that are not in the list any more */
  removed: string[],
  /** New data of the images, `null` for the deleted ones */
  images: Record<string, CloudImageDescriptor | null>,
  /** Milliseconds until the CDN takes requests again */
  pause: number,
};

declare type CollectionSyncResult = SyncResult & {
  name: string,
  isVideo?: boolean,
  error?: string,
};

/** All conditions have to match, an empty one is not used */
declare type ImageFilter = {
  /** Image folder of the collection, the words are not searched in it */
  srcFolder?: string,
  /** Beginning of the path */
  folder?: string,
  /** Words from the path, description or tags */
  query?: string,
  tags?: string[],
  withoutDescription?: boolean,
};

declare type CollectionReport = {
  name: string,
  /** The sync data can not be read, nothing else is checked */
  error?: string,
  imagesCount: number,
  /** This is normal: files are downloaded only when they are needed */
  withoutLocalFile: number,
  /** New and changed local files */
  notUploaded: string[],
  /** Local files that are older than the image on the CDN */
  outdated: string[],
  missingOnCdn: string[],
  /** The missing images that have the same local file */
  canUploadAgain: string[],
  /** Number of images by the reason */
  notChecked: Record<string, number>,
};

declare type CdnUploadSource = {
  bytes: Uint8Array<ArrayBuffer>,
  fileName: string,
  /** Path of the local file, the same as in the sync data */
  imgPath: string,
  sha256: string,
  /** Tells if another image or an old version already has this ID. Needed when the ID is not made by the CDN */
  isIdUsed: (cdnId: string) => boolean,
};

/** `fetch` that rejects on HTTP errors, except for the allowed ones, and waits when the CDN asks for a pause */
declare type CdnRequest = (url: string, init: RequestInit, allowedStatuses?: number[]) => Promise<Response>;

/** All methods get the config with the `apiKey` value */
declare type CdnConnector = {
  name?: string,
  /** Throws an error if the key has a wrong format */
  parseApiKey?: (apiKeyRaw: string) => void,
  /** Adds missing values to the config. Throws an error if a value is needed from the user */
  applyDefaults?: (cfg: Partial<CITConfig>) => void,
  upload: (image: CdnUploadSource, cfg: CITConfig, request: CdnRequest) => Promise<CdnUploadResult>,
  fetchBlob: (image: CdnImageVersion, cfg: CITConfig, request: CdnRequest) => Promise<ArrayBuffer>,
  /** An image that is already deleted from the CDN is not an error */
  remove: (image: CdnImageVersion, cfg: CITConfig, request: CdnRequest) => Promise<void>,
};

declare type CITConfig = {
  name?: string,
  /** Name of a built-in connector or a path to a connector module, such as ./my-cdn.js */
  cdn?: CdnType | (string & {}),
  syncDataPath: string,
  imsDataPath: string,
  imsDataFolder?: string,
  imsDataMinify?: boolean,
  imgSrcFolder: string,
  apiKey: string,
  apiKeyPath?: string,
  /** Name of the environment variable with the API key, it is used before the key file */
  apiKeyEnv?: string,
  projectId?: string,
  imgUrlTemplate?: string,
  previewUrlTemplate?: string,
  /** URL for variants that are not sizes, such as `max`. Without it they are used as names in `imgUrlTemplate` */
  originalUrlTemplate?: string,
  uploadUrlTemplate?: string,
  fetchUrlTemplate?: string,
  removeUrlTemplate?: string,
  imsUrlTemplate?: string,
  variants: string[],
  imgTypes: string[],
  /** @deprecated The dashboard uses only `httpPort` */
  wsPort?: number,
  httpPort?: number,
  /** Network address of the dashboard, 127.0.0.1 by default */
  host?: string,
  /** Lets AI agents delete images and widgets through MCP, off by default */
  allowAgentDelete?: boolean,
  video?: VideoConfig,
  /** Addresses of the page and the player of a video, only in the config of the videos */
  pageUrlTemplate?: string,
  playerUrlTemplate?: string,
};

/** Number of a collection in the config. Its videos are a collection too, with an ID such as `0-video` */
declare type CollectionId = number | string;

declare type Collection = {
  cfg: CITConfig,
  connector: CdnConnector,
  /** Only for videos */
  videoConnector?: VideoConnector,
};

/** A file of the collection that can be uploaded */
declare type OpenedFile = {
  sha256: string,
  /** Data that is read from the file */
  info: Partial<CloudImageDescriptor>,
  upload: (options: {
    /** Data of the file with the same path, if it was uploaded before */
    image?: CloudImageDescriptor,
    /** Tells if another image or an old version already has this ID. Needed when the ID is not made by the CDN */
    isIdUsed: (cdnId: string) => boolean,
  }) => Promise<CdnImageVersion & Partial<CloudImageDescriptor>>,
};

/** What is different in the work with images and videos */
declare type FileKind = {
  /** How many files are uploaded at the same time */
  uploadsLimit: number,
  /** Changed files are uploaded only when the user asks for it */
  isChangeConfirmed: boolean,
  open: (collection: Collection, imgPath: string) => Promise<OpenedFile>,
};

declare type CITRawConfig = CITConfig | CITConfig[];

/** Why the settings of a collection can not be used */
declare type ProfileError = {
  collectionIndex: number,
  text: string,
  /** Reasons by the names of the fields */
  fields: Record<string, string>,
};

/** Data of an IMS widget, the other fields depend on the type */
declare type WidgetData = {
  imsType: string,
  version?: string,
  urlTemplate?: string,
  variants?: string[],
  maxVariantName?: string,
  coverUrl?: string,
  /** Images of the CDN, `srcList` is used without them */
  cdnIdList?: string[],
  /** URLs of images, models or sounds */
  srcList?: string[],
  [field: string]: any,
};

declare type WidgetFile = {
  /** Last change of the file */
  date: string,
  data?: WidgetData,
  /** The reason why the file can not be read */
  error?: string,
};

/** First and last value */
declare type SpotRange = [number, number];

/** What the timeline of a widget shows: images, a share or seconds */
declare type SpotAxis = {
  /** State of the widget that the hotspots depend on, see the `hotspots` docs of IMS */
  stateKey: 'frame' | 'image' | 'share' | 'time',
  /** The last value, the first one is 0 */
  max: number,
  step: number,
  /** Each value is an image */
  hasImages: boolean,
  /** The images are a full turn of an object */
  isTurn: boolean,
};

/** The other fields are described in the `hotspots` docs of IMS */
declare type StorySpot = {
  id: string,
  label?: string,
  color?: string,
  /** Places by the values of the timeline, in shares of the picture size */
  positions?: Record<string, { x: number, y: number }>,
  /** When the hotspot is visible, always without it */
  ranges?: SpotRange[],
  /** Straight lines between the positions. Without it the hotspot turns with the object, if the widget shows a turn */
  movement?: 'line',
  /** The object in a panorama, on a 3D model or on a map that the hotspot stays on */
  anchor?: Record<string, any>,
  /** One place for widgets without a timeline and without anchors */
  x?: number,
  y?: number,
  /** ID of the scene that it opens. The addresses for `ims-viewer` are added at saving */
  scene?: string,
  url?: string,
  action?: string,
  /** It is made without a place, so it waits in the middle of the picture */
  isUnplaced?: true,
  [field: string]: any,
};

declare type StoryScene = {
  /** Name of its file with the hotspots for IMS */
  id: string,
  name: string,
  /** Hash of the widget */
  widget: string,
  spots: StorySpot[],
};

/** Widgets that open each other by hotspots. The first scene is the start */
declare type Story = {
  name: string,
  scenes: StoryScene[],
};

declare type StoryProblem = {
  sceneId: string,
  spotId?: string,
  /** A scene without its widget, a scene without a way to it, a hotspot without a place */
  type: 'widget' | 'way' | 'place',
  text: string,
};

declare type StoryFolder = {
  /** Last saving */
  date: string,
  /** Content by the names of the files, see `storyFiles.js` */
  files?: Record<string, any>,
  /** The reason why the story can not be read */
  error?: string,
};

declare type WsCmdType = 'HELLO' | 'FETCH' | 'REMOVE' | 'UPDATE' | 'EDIT' | 'TEXT' | 'SAVE_IMS' | 'PUB_DATA_IMG' | 'DELETE_IMS' | 'UPDATE_IMS' | 'SAVE_STORY' | 'DELETE_STORY' | 'SAVE_CONFIG' | 'RELOAD' | 'SYNC' | 'RESULT' | 'ACTIVITY' | 'RETRY' | 'DISCARD' | 'CLEAR_ACTIVITY' | 'CHECK' | 'UPLOAD_AGAIN' | 'RESTORE_VERSION' | 'DELETE_VERSIONS' | 'UPLOAD_CHANGED' | 'GET_ACCOUNT' | 'SIGN_IN' | 'SET_VISIBILITY';

declare type WsMsg = {
  cmd: WsCmdType,
  /** The `RESULT` of a command has the same number */
  id?: number,
  data: any,
};

declare type OpenDashboard = {
  address: string,
  /** Version of the config that the dashboard uses */
  configHash: string,
};

declare type WsMsgData = {
  localPath?: string,
  imgData?: string,
  hash?: string,
  srcData?: any,
  collectionIndex?: CollectionId,
  /** The dashboard shows no message about a successful change */
  isSilent?: boolean,
  config?: CITConfig,
}

declare type McpContent = {
  type: 'text',
  text: string,
} | {
  type: 'image',
  /** Base64 */
  data: string,
  mimeType: string,
};

declare type McpTool = {
  description: string,
  /** JSON Schema */
  inputSchema: Record<string, unknown>,
  annotations: import('@modelcontextprotocol/server').ToolAnnotations,
  /** Data for the agent, or ready content if it has pictures. A thrown error becomes the answer */
  run: (input: any) => Promise<object | McpContent[]>,
};
