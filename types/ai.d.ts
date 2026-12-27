declare type AiServiceType = 'gemini' | 'openai';

declare type AiServiceConfig = {
  model?: string,
  /** For descriptions and tags */
  textModel?: string,
  apiKeyPath?: string,
  apiKeyEnv?: string,
  /** Another address of the API, for example of a proxy */
  apiUrl?: string,
};

/** The services are used if they have a key */
declare type AiConfig = Partial<Record<AiServiceType, AiServiceConfig>> & {
  /** The main one: for descriptions, for AI agents, and for requests without an own choice */
  service: AiServiceType,
  /** Of descriptions and tags, such as `German`. English without it */
  language?: string,
  /** The pictures with their prompts stay here, collections can have the same folder */
  folder?: string,
  /** AI agents can make images with `cit mcp` */
  allowAgents?: boolean,
  /** Collections with the same folder are counted together */
  agentImagesPerDay?: number,
};

/** What the user has asked for */
declare type AiRequestSettings = {
  prompt: string,
  /** Paths of images of the collection and IDs of AI pictures, see `iso/aiPictureId.js` */
  references: string[],
  /** Such as `16:9`. Without it the service chooses */
  aspectRatio?: string,
  size: string,
  /** Only for services that have it */
  quality?: string,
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
  /** The main one is the first. Empty if the collection does not use AI */
  services: {
    service: AiServiceType,
    model: string,
    /** Why it can not make pictures */
    error: string,
  }[],
  requests: AiRequest[],
};

declare type AiAccount = AiServiceConfig & {
  apiKey: string,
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
    account: AiAccount,
    signal: AbortSignal,
  ) => Promise<Uint8Array>,
  /** The answer has the shape of the JSON schema, but its values are not checked */
  readPicture: (
    request: { prompt: string, picture: { bytes: Uint8Array, mimeType: string }, schema: object },
    account: AiAccount,
  ) => Promise<any>,
};
