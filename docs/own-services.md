# Your own services

The built-in services are only for convenience. CIT can keep images and videos in any storage, and use any AI API, with a small JavaScript module that sends the requests.

Some services need no module:

- An AI service or a local program with the API of OpenAI, such as OpenRouter: see [Custom AI API](./ai-tools.md#custom-ai-api).
- An image storage with the API of Cloudflare Images: see [Custom URLs](./connectors.md#custom-urls).

## Connect a module

Put the file into your project, and set its path in "Settings" of the dashboard, or in the config. The path is relative to the project folder, and starts with `./`:

- [Images](#images): "CDN", "Own module", or `cdn` in the config
- [Videos](#videos): "Video", "Own module", or `video.service`
- [AI tools](#ai-tools): "Custom AI API", "Own module", or `ai.custom.module`

```json
{
  "cdn": "./my-cdn.js",
  "video": {
    "service": "./my-video.js"
  },
  "ai": {
    "service": "custom",
    "custom": {
      "module": "./my-ai.js"
    }
  }
}
```

These rules are the same for all modules:

- The module has a default export with a name and methods.
- `request` works like `fetch`, but throws an error when the service refuses the request, and waits when the service limits the number of requests. The last argument is a list of statuses that are not errors.
- The key comes from a file or from an environment variable, see [API key](./configuration.md#api-key). Do not write it into the module.
- The module runs with your rights, like any other code of your project. Use only modules that you trust.
- Restart CIT after a change in the module.
- All arguments and results are described by the types `CdnConnector` in [types.d.ts](../types/types.d.ts), `VideoModule` in [videos.d.ts](../types/videos.d.ts) and `AiModule` in [ai.d.ts](../types/ai.d.ts).

## Images

`upload`, `fetchBlob` and `remove` are required:

```js
const API_URL = 'https://api.example.com/images';

let getHeaders = ({ apiKey }) => ({
  'Authorization': `Bearer ${apiKey}`,
});

export default {
  name: 'My CDN',

  // Optional: adds default values to the config
  applyDefaults(cfg) {
    cfg.imgUrlTemplate ??= 'https://img.example.com/{UID}?width={VARIANT}';
    cfg.originalUrlTemplate ??= 'https://img.example.com/{UID}';
  },

  async upload({ bytes, fileName }, cfg, request) {
    let response = await request(`${API_URL}?name=${encodeURIComponent(fileName)}`, {
      method: 'POST',
      headers: getHeaders(cfg),
      body: bytes,
    });
    let { id } = await response.json();
    return {
      cdnId: id,
    };
  },

  async fetchBlob({ cdnId }, cfg, request) {
    let response = await request(`https://img.example.com/${cdnId}`, {
      method: 'GET',
    });
    return response.arrayBuffer();
  },

  async remove({ cdnId }, cfg, request) {
    await request(`${API_URL}/${cdnId}`, {
      method: 'DELETE',
      headers: getHeaders(cfg),
    }, [404]);
  },
};
```

- The image URL has to be in `imgUrlTemplate`, from the config or from `applyDefaults`. See [URL templates](./configuration.md#url-template-syntax) and [Variants](./configuration.md#variants).
- `cfg.apiKey` is the text of the key. CIT needs a key file for images. If your storage has no key, write any text to the file.
- `upload` also gets `imgPath`, `sha256` and `isIdUsed(cdnId)`. If you make the ID yourself, for example from the file path, use `isIdUsed` to not replace an older version of the image that published pages still use.
- `upload` can return `remoteId` if the API needs another ID than image URLs, and `uploadDate`. `fetchBlob` and `remove` get both IDs.
- `parseApiKey(apiKey)` is optional. It throws an error if the key has a wrong format, and the settings show the reason.

## Videos

A name, `upload`, `getInfo` and `remove` are required. This module keeps the files in a storage, and pages play them with the usual `<video>` tag:

```js
import crypto from 'crypto';
import fs from 'fs';

const API_URL = 'https://storage.example.com';

let getHeaders = ({ apiKey }) => ({
  'Authorization': `Bearer ${apiKey}`,
});

export default {
  name: 'My storage',

  async upload({ filePath }, cfg, request) {
    let cdnId = crypto.randomUUID();
    await request(`${API_URL}/${cdnId}.mp4`, {
      method: 'PUT',
      headers: getHeaders(cfg),
      body: await fs.openAsBlob(filePath),
    });
    return {
      cdnId,
    };
  },

  async getInfo(cdnIds, cfg, request) {
    let infos = {};
    for (let cdnId of cdnIds) {
      let fileUrl = `https://files.example.com/${cdnId}.mp4`;
      let { ok } = await request(fileUrl, {
        method: 'HEAD',
      }, [404]);
      if (ok) {
        infos[cdnId] = {
          fileUrl,
        };
      }
    }
    return infos;
  },

  async remove({ cdnId }, cfg, request) {
    await request(`${API_URL}/${cdnId}.mp4`, {
      method: 'DELETE',
      headers: getHeaders(cfg),
    }, [404]);
  },
};
```

- `name` is saved with each video. Do not change it later, otherwise CIT takes the videos for the ones of another service.
- `cfg.video` has all values of the `video` part of the config, also your own ones. `cfg.apiKey` is the text of the key file, default: `./CIT_VIDEO_KEY`, or of the variable in `apiKeyEnv`. It is empty without a key.
- `upload` also gets `fileSize`, `sha256`, `title`, `alt`, `tags`, `visibility`, `oldId` and `onProgress(share)` with a share from 0 to 1. After an error CIT tries again. Set `isFinal` of the error to `true` if that is useless.
- `getInfo` returns data by the IDs, without the videos that the service does not have. All fields are optional: `state` (`processing`, `ready` or `failed`, default: `ready`), `progress`, `error`, `duration` in seconds, `width`, `height`, `posterUrl` for the picture and `fileUrl` for an MP4 file. CIT asks again until no video is `processing`.

Everything else is optional:

- `applyDefaults(cfg)` sets the addresses of a service with its own player. `{UID}` is the ID of the video: `cfg.playerUrlTemplate` for the player in the embed code, `cfg.pageUrlTemplate` for the link, `cfg.previewUrlTemplate` for the picture, `cfg.subtitlesUrlTemplate` with `{UID}` and `{LANGUAGE}`, and `cfg.widgetFields` for IMS widgets, such as `{ hlsSrc: 'https://example.com/{UID}/playlist.m3u8' }`. Without `widgetFields` the widgets play the MP4 file.
- `setVisibility(cdnId, visibility, cfg, request)` lets you choose who can see a video. `visibilities` is the list of the choices, default: `['private', 'unlisted']`. `getInfo` then returns `visibility` too. Nobody can watch a private video on your pages. Without this method all videos are unlisted.
- `setCover(cdnId, { readImage, time, duration }, cfg, request)` sends a cover, `await readImage()` gives its bytes. Without it the cover is shown only in widgets and in the usual `<video>` tag.
- `setSubtitles(cdnId, { language, label, content, trackId }, cfg, request)` sends subtitles and can return their ID. `removeSubtitles(trackId, cfg, request)` is needed with it. Without them the service gets no subtitles.
- `getAccount(cfg, request)` returns `{ name }` for the right panel, or `{ isConnected: false, error }` with the reason why the service can not be used.

## AI tools

Only `createImage` is required. `readPicture` is for suggested descriptions and tags:

```js
const API_URL = 'https://api.example.com';

export default {
  name: 'My AI',

  // Optional: what the user can choose, the first size and quality are the defaults
  sizes: ['1024', '2048'],
  aspectRatios: ['1:1', '16:9'],
  qualities: {
    draft: 'Draft',
    best: 'Best',
  },
  maxReferences: 0,

  async createImage({ prompt, size, aspectRatio, quality }, { apiKey }, { request, signal }) {
    let response = await request(`${API_URL}/images`, {
      method: 'POST',
      signal,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        size,
        aspectRatio,
        quality,
      }),
    });
    return new Uint8Array(await response.arrayBuffer());
  },

  async readPicture({ prompt, picture, schema }, { apiKey }, { request }) {
    let response = await request(`${API_URL}/describe`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': picture.mimeType,
      },
      body: picture.bytes,
    });
    let { text, tags } = await response.json();
    return {
      description: text,
      tags,
    };
  },
};
```

- `createImage` returns the bytes of one JPEG, PNG or WEBP file. For several images CIT calls it several times. `signal` stops the request when the user clicks "Stop".
- `createImage` also gets `references` and `isTransparent`. `maxReferences` is the number of references that the API takes, default: 16.
- Without `sizes` the size is `Auto`. Without a choice of the user there is no `aspectRatio`.
- `references` and `picture` have `bytes` and `mimeType`.
- `readPicture` returns an object that fits `schema`, a JSON schema with `description` and `tags`. `prompt` has the task, with the language of the answer.
- The second argument has all values of `ai.custom` and the text of the key, default file: `./CIT_AI_KEY`. The key can be missing if the API needs none.
