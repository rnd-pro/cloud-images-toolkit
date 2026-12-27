declare type AiServiceType = 'gemini';

declare type AiConfig = {
  service: AiServiceType,
  model?: string,
  /** For descriptions and tags */
  textModel?: string,
  /** Of descriptions and tags, such as `German`. English without it */
  language?: string,
  /** The pictures with their prompts stay here, collections can have the same folder */
  folder?: string,
  /** AI agents can make images with `cit mcp` */
  allowAgents?: boolean,
  /** Collections with the same folder are counted together */
  agentImagesPerDay?: number,
  apiKeyPath?: string,
  apiKeyEnv?: string,
  /** Another address of the API, for example of a proxy */
  apiUrl?: string,
};

/** What the user has asked for */
declare type AiRequestSettings = {
  prompt: string,
  /** Paths of images of the collection and IDs of AI pictures, see `iso/aiPictureId.js` */
  references: string[],
  /** Such as `16:9`. Without it the service chooses */
  aspectRatio?: string,
  size: string,
  isTransparent?: boolean,
};

declare type AiPicture = {
  /** It is a part of the ID and does not change when other pictures are deleted */
  number: number,
  /** A ready picture has no state */
  state?: 'running' | 'failed',
  error?: string,
  /** Extension of the file */
  type?: string,
  width?: number,
  height?: number,
  /** Path of the image in the collection */
  savedAs?: string,
};

declare type AiRequest = AiRequestSettings & {
  id: string,
  date: string,
  service: AiServiceType,
  model: string,
  /** Made by an AI agent, not in the dashboard */
  isAgent?: boolean,
  pictures: AiPicture[],
};

/** Everything that the dashboard needs for the AI tools of a collection */
declare type AiData = {
  /** Without it the collection does not use AI */
  service?: AiServiceType,
  model?: string,
  /** Why new pictures can not be made */
  error?: string,
  requests: AiRequest[],
};

/** Suggested texts of an image */
declare type AiDescription = {
  alt: string,
  /** Without the ones that the image has already */
  tags: string[],
};

declare type AiConnector = {
  /** Bytes of all references together */
  maxReferencesSize: number,
  /** One picture for one request. The signal stops the waiting */
  createImage: (
    request: Omit<AiRequestSettings, 'references'> & { references: { bytes: Uint8Array, mimeType: string }[] },
    ai: AiConfig & { apiKey: string },
    signal: AbortSignal,
  ) => Promise<Uint8Array>,
  /** The answer has the shape of the JSON schema, but its values are not checked */
  readPicture: (
    request: { prompt: string, picture: { bytes: Uint8Array, mimeType: string }, schema: object },
    ai: AiConfig & { apiKey: string },
  ) => Promise<any>,
};
