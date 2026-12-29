declare type AiServiceType = 'gemini' | 'openai' | 'custom';

declare type AiServiceConfig = {
  model?: string,
  /** For descriptions and tags */
  textModel?: string,
  apiKeyPath?: string,
  apiKeyEnv?: string,
  /** Of a custom API with its version, such as `https://openrouter.ai/api/v1`. For the other services only another address, for example of a proxy */
  apiUrl?: string,
  /** Only for a custom API: path to a module for an API that does not work like the one of OpenAI, such as `./my-ai.js` */
  module?: string,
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

/** What a service can do, see `iso/aiServices.js` */
declare type AiServiceData = Pick<import('../src/iso/aiServices.js').AiService, 'name' | 'aspectRatios' | 'sizes' | 'defaultSize' | 'qualities' | 'defaultQuality' | 'maxReferences' | 'prices'> & {
  service: AiServiceType,
  model: string,
  /** Why it can not make pictures */
  error: string,
};

/** Everything that the dashboard needs for the AI tools of a collection */
declare type AiData = {
  /** The main one is the first. Empty if the collection does not use AI */
  services: AiServiceData[],
  requests: AiRequest[],
};

declare type AiAccount = AiServiceConfig & {
  /** Empty for an API that needs no key */
  apiKey: string,
};

/** Suggested texts of an image */
declare type AiDescription = {
  alt: string,
  /** Without the ones that the image has already */
  tags: string[],
};

/** The settings of the service come with its key */
declare type AiConnector = {
  /** Bytes of all references together */
  maxReferencesSize?: number,
  /** One picture for one request. The signal stops the waiting */
  createImage: (
    input: Omit<AiRequestSettings, 'references'> & { references: AiFile[] },
    account: AiAccount,
    tools: { request: CdnRequest, signal: AbortSignal },
  ) => Promise<Uint8Array>,
  /** The answer has the shape of the JSON schema, but its values are not checked */
  readPicture?: (
    input: { prompt: string, picture: AiFile, schema: object },
    account: AiAccount,
    tools: { request: CdnRequest },
  ) => Promise<any>,
};

declare type AiFile = {
  bytes: Uint8Array,
  mimeType: string,
};

/** The default export of `ai.custom.module`. The missing values are the same as for a custom API without a module */
declare type AiModule = AiConnector & Partial<Pick<AiServiceData, 'name' | 'aspectRatios' | 'sizes' | 'qualities' | 'maxReferences'>>;
