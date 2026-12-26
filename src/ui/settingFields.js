/**
 * @typedef {Object} SettingField
 * @property {string} id - name of the field in the config
 * @property {string} name
 * @property {'text' | 'number' | 'switch' | 'select' | 'chips'} control
 * @property {string} [note]
 * @property {any} [defaultValue]
 * @property {string} [placeholder]
 * @property {Record<string, string>} [options] - names by values
 * @property {Record<string, Partial<SettingField>>} [byCdn] - what is different for a CDN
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
 * @param {string} id
 * @param {CITConfig} profile
 */
export function getSetting(id, profile) {
  let { byCdn, defaultValue, ...field } = FIELDS.get(id);
  let cdn = profile.cdn || '';
  let isOwnModule = id === 'cdn' && !Object.hasOwn(CDN_NAMES, cdn);
  return {
    ...field,
    ...byCdn?.[cdn],
    ...isOwnModule && {
      options: {
        ...CDN_NAMES,
        [cdn]: cdn,
      },
    },
    value: profile[id] ?? defaultValue,
  };
}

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
  let isDefault = value === FIELDS.get(id).defaultValue && !Object.hasOwn(saved, id);
  /** @type {Record<string, any>} */
  let changed = {
    ...profile,
    [id]: value,
  };
  if (isEmpty || isDefault) {
    delete changed[id];
  }
  // A returned value has its old place, so the undone change is not a change
  let names = Object.keys({
    ...saved,
    ...changed,
  }).filter((name) => Object.hasOwn(changed, name));
  return /** @type {CITConfig} */ (Object.fromEntries(names.map((name) => [name, changed[name]])));
}
