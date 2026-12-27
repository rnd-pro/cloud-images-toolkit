import { AI_SERVICES } from '../iso/aiServices.js';
import { VIDEO_SERVICES } from '../iso/videoServices.js';

/**
 * @typedef {Object} SettingField
 * @property {string} id - name of the field in the config, `video.service` is a field of `video`
 * @property {string} name
 * @property {'text' | 'number' | 'switch' | 'select' | 'chips'} control
 * @property {string} [note]
 * @property {any} [defaultValue]
 * @property {string} [placeholder]
 * @property {Record<string, string>} [options] - names by values
 * @property {Record<string, Partial<SettingField>>} [byCdn] - what is different for a CDN
 * @property {Partial<Record<VideoServiceType, Partial<SettingField>>>} [byVideoService]
 * @property {VideoServiceType} [videoService] - the field is only for this service
 */

/** @type {Record<string, string>} */
const CDN_NAMES = {
  cloudflare: 'Cloudflare Images',
  cloudinary: 'Cloudinary',
  imagekit: 'ImageKit',
  bunny: 'Bunny.net',
  '': 'Own URLs',
};

/** @type {(id: string, name: string) => SettingField} */
let createRequest = (id, name) => ({
  id,
  name,
  control: 'text',
  placeholder: 'Default of the CDN',
  byCdn: {
    '': {
      placeholder: '',
    },
  },
});

/** @type {{ name: string, fields: SettingField[] }[]} */
export const SETTING_GROUPS = [
  {
    name: 'Collection',
    fields: [
      {
        id: 'name',
        name: 'Name',
        control: 'text',
        note: 'Shown in the dashboard and to AI agents',
      },
      {
        id: 'cdn',
        name: 'CDN',
        control: 'select',
        note: 'The service that stores the images',
        options: CDN_NAMES,
        byCdn: {
          '': {
            note: 'A service with the API of Cloudflare Images at your own URLs',
          },
        },
      },
      {
        id: 'projectId',
        name: 'Project ID',
        control: 'text',
        note: 'Replaces {PROJECT} in the URLs',
        byCdn: {
          cloudflare: {
            name: 'Account ID',
            note: 'From the Cloudflare dashboard',
          },
          cloudinary: {
            name: 'Cloud name',
            placeholder: 'From the API key',
          },
          imagekit: {
            name: 'URL endpoint',
            placeholder: 'From the API key',
          },
          bunny: {
            name: 'Storage zone',
            placeholder: 'From the API key',
          },
        },
      },
      {
        id: 'apiKeyPath',
        name: 'API key file',
        control: 'text',
        note: 'Keep this file out of Git',
        byCdn: {
          cloudinary: {
            note: 'Its text is cloud_name:api_key:api_secret. Keep this file out of Git',
          },
          imagekit: {
            note: 'Its text is private_key:url_endpoint. Keep this file out of Git',
          },
          bunny: {
            note: 'Its text is storage_password:storage_zone:pull_zone_url. Keep this file out of Git',
          },
        },
      },
      {
        id: 'apiKeyEnv',
        name: 'API key variable',
        control: 'text',
        note: 'Name of the environment variable with the key. It is used before the file',
      },
    ],
  },
  {
    name: 'Images',
    fields: [
      {
        id: 'variants',
        name: 'Image sizes',
        control: 'chips',
        note: 'Widths in pixels, max is the original size. The code for pages uses them',
        byCdn: {
          cloudflare: {
            note: 'Must exist as variants in Cloudflare Images. The code for pages uses them',
          },
        },
      },
      {
        id: 'imgUrlTemplate',
        name: 'Image URL',
        control: 'text',
        note: '{UID} is the image ID, {VARIANT} is the size',
        placeholder: 'Default of the CDN',
        byCdn: {
          '': {
            placeholder: '',
          },
        },
      },
      {
        id: 'previewUrlTemplate',
        name: 'Preview URL',
        control: 'text',
        note: 'For the pictures in the dashboard',
        placeholder: 'The same as the image URL',
      },
      {
        id: 'originalUrlTemplate',
        name: 'Original URL',
        control: 'text',
        note: 'For sizes that are not numbers, such as max',
      },
      {
        id: 'imgSrcFolder',
        name: 'Folder',
        control: 'text',
        note: 'CIT uploads new files from here',
      },
      {
        id: 'imgTypes',
        name: 'File types',
        control: 'chips',
      },
      {
        id: 'syncDataPath',
        name: 'Collection file',
        control: 'text',
        note: 'The list of images with descriptions and tags. CIT uploads all images again if this file is new',
      },
    ],
  },
  {
    name: 'Video',
    fields: [
      {
        id: 'video.service',
        name: 'Service',
        control: 'select',
        note: 'Stores the videos and shows them on your pages',
        options: {
          '': 'No videos',
          ...Object.fromEntries(Object.entries(VIDEO_SERVICES).map(([type, { name }]) => [type, name])),
        },
        byVideoService: {
          bunny: {
            note: 'Everybody with the address of a video can watch it. Switch on "MP4 Fallback" in the settings of the library, then pages can use the usual video tag',
          },
        },
      },
      {
        id: 'video.libraryId',
        name: 'Library ID',
        control: 'text',
        note: 'On bunny.net: Stream, your library, API',
        videoService: 'bunny',
      },
      {
        id: 'video.host',
        name: 'Host name',
        control: 'text',
        note: 'CDN Hostname from the same page',
        placeholder: 'my-zone.b-cdn.net',
        videoService: 'bunny',
      },
      {
        id: 'video.accountId',
        name: 'Account ID',
        control: 'text',
        note: 'On the Stream page of the Cloudflare dashboard',
        videoService: 'cloudflare',
      },
      {
        id: 'video.customerSubdomain',
        name: 'Host name',
        control: 'text',
        note: 'Customer subdomain from the same page',
        placeholder: 'customer-1a2b3c.cloudflarestream.com',
        videoService: 'cloudflare',
      },
      {
        id: 'video.srcFolder',
        name: 'Folder',
        control: 'text',
        note: 'CIT uploads new videos from here. Keep it out of Git, videos are large',
        placeholder: './cit-videos/',
      },
      {
        id: 'video.syncDataPath',
        name: 'Collection file',
        control: 'text',
        note: 'The list of videos with descriptions and tags. CIT uploads all videos again if this file is new',
        placeholder: './cit-video-data.json',
      },
      {
        id: 'video.apiKeyPath',
        name: 'Google client file',
        control: 'text',
        note: 'File of a "Desktop app" client from Google Cloud. CIT adds your sign-in to it. Keep this file out of Git',
        placeholder: VIDEO_SERVICES.youtube.apiKeyPath,
        byVideoService: {
          bunny: {
            name: 'API key file',
            note: 'The API key of the library. Keep this file out of Git',
            placeholder: VIDEO_SERVICES.bunny.apiKeyPath,
          },
          cloudflare: {
            name: 'API token file',
            note: 'An API token with the permission "Stream: Edit". Keep this file out of Git',
            placeholder: VIDEO_SERVICES.cloudflare.apiKeyPath,
          },
        },
      },
      {
        id: 'video.apiKeyEnv',
        name: 'Client variable',
        control: 'text',
        note: 'Name of the environment variable with the text of this file, for CI. It is used before the file',
        byVideoService: {
          bunny: {
            name: 'API key variable',
            note: 'Name of the environment variable with the key, for CI. It is used before the file',
          },
          cloudflare: {
            name: 'API token variable',
            note: 'Name of the environment variable with the token, for CI. It is used before the file',
          },
        },
      },
    ],
  },
  {
    name: 'Widgets',
    fields: [
      {
        id: 'imsDataFolder',
        name: 'Folder',
        control: 'text',
        note: 'The dashboard saves widgets here',
      },
      {
        id: 'imsUrlTemplate',
        name: 'Widget URL',
        control: 'text',
        note: 'Where your site has the saved files. {HASH} is the file name',
        placeholder: 'The code for pages has the whole widget',
      },
      {
        id: 'imsDataMinify',
        name: 'Small files',
        control: 'switch',
        note: 'Turn off if you read the files or compare them in Git',
        defaultValue: true,
      },
    ],
  },
  {
    name: 'AI tools',
    fields: [
      {
        id: 'ai.service',
        name: 'Service',
        control: 'select',
        note: 'Makes images in the AI Tools tab, and suggests descriptions. You pay the service for each request',
        options: {
          '': 'Not used',
          ...Object.fromEntries(Object.entries(AI_SERVICES).map(([type, { name }]) => [type, name])),
        },
      },
      {
        id: 'ai.apiKeyPath',
        name: 'API key file',
        control: 'text',
        note: 'A key from Google AI Studio with billing. Keep this file out of Git',
        placeholder: AI_SERVICES.gemini.apiKeyPath,
      },
      {
        id: 'ai.apiKeyEnv',
        name: 'API key variable',
        control: 'text',
        note: 'Name of the environment variable with the key. It is used before the file',
      },
      {
        id: 'ai.language',
        name: 'Language',
        control: 'text',
        note: 'Of the suggested descriptions and tags',
        placeholder: 'English',
      },
      {
        id: 'ai.model',
        name: 'Model for images',
        control: 'text',
        placeholder: AI_SERVICES.gemini.model,
      },
      {
        id: 'ai.textModel',
        name: 'Model for descriptions',
        control: 'text',
        placeholder: AI_SERVICES.gemini.textModel,
      },
      {
        id: 'ai.folder',
        name: 'Folder',
        control: 'text',
        note: 'The results with their prompts stay here until you delete them. Keep it out of Git',
        placeholder: './cit-ai/',
      },
    ],
  },
  {
    name: 'Requests to the CDN',
    fields: [
      createRequest('uploadUrlTemplate', 'Upload URL'),
      createRequest('fetchUrlTemplate', 'Download URL'),
      createRequest('removeUrlTemplate', 'Delete URL'),
    ],
  },
  {
    name: 'Dashboard and AI agents',
    fields: [
      {
        id: 'httpPort',
        name: 'Port',
        control: 'number',
        placeholder: 'Any free port',
      },
      {
        id: 'host',
        name: 'Network address',
        control: 'text',
        note: 'With 0.0.0.0 everybody in your network can open the dashboard and delete images',
        placeholder: '127.0.0.1, only this computer',
      },
      {
        id: 'allowAgentDelete',
        name: 'AI agents can delete',
        control: 'switch',
        note: 'Images and widgets of this collection, also from the CDN',
        defaultValue: false,
      },
    ],
  },
];

/** @type {Map<string, SettingField>} */
const FIELDS = new Map(SETTING_GROUPS.flatMap(({ fields }) => fields.map((field) => [field.id, field])));

/** @param {ProfileError} error */
export let hasOnlyFieldErrors = ({ fields }) => Object.keys(fields).length > 0 && Object.keys(fields).every((id) => FIELDS.has(id));

/**
 * @param {Record<string, any>} profile
 * @param {string} id
 */
export let getConfigValue = (profile, id) => id.split('.').reduce((value, name) => value?.[name], profile);

/**
 * @param {string} id
 * @param {CITConfig} profile
 */
export function getSetting(id, profile) {
  let { byCdn, byVideoService, videoService, defaultValue, ...field } = FIELDS.get(id);
  let cdn = profile.cdn || '';
  let service = profile.video?.service;
  let isOwnModule = id === 'cdn' && !Object.hasOwn(CDN_NAMES, cdn);
  return {
    ...field,
    ...byCdn?.[cdn],
    ...byVideoService?.[service],
    isHidden: Boolean(videoService) && videoService !== service,
    ...isOwnModule && {
      options: {
        ...CDN_NAMES,
        [cdn]: cdn,
      },
    },
    value: getConfigValue(profile, id) ?? defaultValue,
  };
}

/**
 * @param {Record<string, any>} changed
 * @param {Record<string, any>} saved
 * @returns {Record<string, any>} a returned value has its old place, so the undone change is not a change
 */
function withSavedOrder(changed, saved) {
  let names = Object.keys({
    ...saved,
    ...changed,
  }).filter((name) => changed[name] !== undefined);
  return Object.fromEntries(names.map((name) => [name, changed[name]]));
}

/**
 * What stays after a change of the service: the files, and the library that the videos are still in
 * @type {Record<'video' | 'ai', (profile: CITConfig, saved: CITConfig) => Record<string, any>>}
 */
const KEPT_FIELDS = {
  video: ({ video }, saved) => {
    let { srcFolder, syncDataPath } = video || saved.video || /** @type {Partial<VideoConfig>} */ ({});
    let { libraryId, host, accountId, customerSubdomain } = saved.video || /** @type {Partial<VideoConfig>} */ ({});
    return {
      srcFolder,
      syncDataPath,
      libraryId,
      host,
      accountId,
      customerSubdomain,
    };
  },
  ai: ({ ai }, saved) => ({
    folder: (ai || saved.ai)?.folder,
    language: (ai || saved.ai)?.language,
  }),
};

/**
 * An empty value and a default value do not need a line in the config
 * @param {CITConfig} profile
 * @param {CITConfig} saved - the profile before all changes
 * @param {string} id
 * @param {any} value
 * @returns {CITConfig}
 */
export function withConfigValue(profile, saved, id, value) {
  let isEmpty = value === '' || Number.isNaN(value) || Array.isArray(value) && !value.length;
  let isDefault = value === FIELDS.get(id).defaultValue && getConfigValue(saved, id) === undefined;
  let newValue = isEmpty || isDefault ? undefined : value;
  let [partName, name] = id.split('.');
  if (!name) {
    return /** @type {CITConfig} */ (withSavedOrder({
      ...profile,
      [id]: newValue,
    }, saved));
  }
  let savedPart = saved[partName];
  let part = withSavedOrder(name === 'service' ? {
    // The key of another service does not fit
    ...(newValue === savedPart?.service && savedPart),
    ...KEPT_FIELDS[partName](profile, saved),
    service: newValue,
  } : {
    ...profile[partName],
    [name]: newValue,
  }, savedPart || {});
  let isUsed = Object.keys(part).length > 0 && !(name === 'service' && isEmpty);
  return /** @type {CITConfig} */ (withSavedOrder({
    ...profile,
    [partName]: isUsed ? part : undefined,
  }, saved));
}
