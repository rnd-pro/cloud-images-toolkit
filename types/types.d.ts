declare type CloudImageDescriptor = {
  cdnId: string,
  /** ID for the CDN API, if it differs from the one in image URLs */
  remoteId?: string,
  uploadDate: string,
  /** Hash of the uploaded file. Images uploaded by CIT 1.x get it when there is a local file */
  sha256?: string,
  /** Previous CDN copies of a changed image, published pages can still use them */
  oldVersions?: CdnImageVersion[],
  imageName: string,
  alt: string,
  tags?: string[],
  width: string,
  height: string,
  aspectRatio: string,
  srcFormat: string,
};

declare type CdnType = 'cloudflare' | 'cloudinary' | 'imagekit' | 'bunny';

declare type CdnUploadResult = {
  cdnId: string,
  remoteId?: string,
  uploadDate: string,
};

declare type CdnImageVersion = CdnUploadResult & {
  sha256?: string,
};

declare type SyncResult = {
  done: number,
  failed: number,
};

declare type CdnConnector = {
  name: string,
  upload: (imgBytes: Uint8Array<ArrayBuffer>, fileName: string, cfg: CITConfig, imgPath: string, isIdUsed: (cdnId: string) => boolean) => Promise<CdnUploadResult>,
  fetchBlob: (cdnId: string, cfg: CITConfig) => Promise<ArrayBuffer>,
  remove: (remoteId: string, cfg: CITConfig) => Promise<void>,
  applyDefaults: (cfg: Partial<CITConfig>) => void,
  parseApiKey: (apiKeyRaw: string) => void,
};

declare type CITConfig = {
  name?: string,
  cdn?: CdnType,
  syncDataPath: string,
  imsDataPath: string,
  imsDataFolder?: string,
  imsDataMinify?: boolean,
  imgSrcFolder: string,
  apiKey: string,
  apiKeyPath?: string,
  projectId?: string,
  imgUrlTemplate?: string,
  previewUrlTemplate?: string,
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
};

declare type Collection = {
  cfg: CITConfig,
  connector: CdnConnector | null,
};

declare type CITRawConfig = CITConfig | CITConfig[];

declare type WsCmdType = 'HELLO' | 'FETCH' | 'REMOVE' | 'UPDATE' | 'EDIT' | 'TEXT' | 'SAVE_IMS' | 'PUB_DATA_IMG' | 'DELETE_IMS' | 'UPDATE_IMS' | 'SAVE_CONFIG' | 'RELOAD';

declare type WsMsg = {
  cmd: WsCmdType,
  data: any,
};

declare type WsMsgData = {
  localPath?: string,
  imgData?: string,
  hash?: string,
  srcData?: any,
  collectionIndex?: number,
  config?: CITConfig,
}

