# Configuration

You can change the config in the dashboard: open "Settings" in the collection menu. The values are checked before saving, and CIT restarts with them.

To create it, run `cit init`, or add a `cit-config.json` file to your project root. A reference template is included in the package as [`cit-config_REFERENCE.json`](../cit-config_REFERENCE.json):

```json
{
  "name": "My Collection",
  "cdn": "cloudflare",
  "syncDataPath": "./cit-sync-data.json",
  "imsDataFolder": "./ims-widgets/",
  "imsDataMinify": true,
  "imgSrcFolder": "./cit-store/",
  "apiKeyPath": "./CIT_API_KEY",
  "projectId": "<YOUR_PROJECT_ID>",
  "imgUrlTemplate": "https://<YOUR_DOMAIN>/images/{UID}/{VARIANT}",
  "previewUrlTemplate": "https://<YOUR_DOMAIN>/images/{UID}/{VARIANT}",
  "imsUrlTemplate": "https://<YOUR_DOMAIN>/ims/{HASH}.json",
  "variants": ["120", "320", "640", "860", "1024", "1200", "2048", "max"],
  "imgTypes": ["png", "jpg", "jpeg", "webp", "gif", "svg"],
  "httpPort": 8081
}
```

- `name` - shown in the dashboard and to AI agents
- `cdn` - the service that stores the images, see [CDN connectors](./connectors.md), or the path of [your own module](./own-services.md)
- `projectId` - ID of your account, depends on the CDN
- `apiKeyPath`, `apiKeyEnv` - where the [API key](#api-key) is
- `imgSrcFolder` - image folder, CIT uploads new files from here
- `syncDataPath` - the [sync data file](./synchronization.md#sync-data-file). If it is new, CIT uploads all images of the folder again
- `imgTypes` - file types that are uploaded
- `variants` - image sizes for the embed code, see [Variants](#variants)
- `imgUrlTemplate`, `previewUrlTemplate` - image URLs for pages and for the dashboard, see [URL templates](#url-template-syntax)
- `originalUrlTemplate` - URL for sizes that are not numbers, such as `max`
- `uploadUrlTemplate`, `fetchUrlTemplate`, `removeUrlTemplate` - requests to the CDN. The connectors set them
- `imsDataFolder` - folder of [widgets and stories](./widgets-and-stories.md)
- `imsUrlTemplate` - where your site has the files of this folder
- `imsDataMinify` - `false` makes these files easier to read and to compare in Git
- `httpPort` - port of the dashboard, any free port if it is empty
- `host` - network address of the dashboard, see [Network access](./troubleshooting.md#network-access)
- `allowAgentDelete` - [AI agents](./mcp.md#deletion) can delete images, widgets and stories, default: `false`
- `video` - settings of [Videos](./videos.md)
- `ai` - settings of the [AI tools](./ai-tools.md)

## Multi-Collection Support

CIT supports managing multiple collections simultaneously. Instead of a single object, you can configure `cit-config.json` as an array of collection objects. Each collection will operate independently with its own CDN settings, keys, and paths. A reference for this format can be found in [`cit-config_MULTI_REFERENCE.json`](../cit-config_MULTI_REFERENCE.json).

When the `cdn` field is set, CIT uses a built-in connector that auto-fills upload, fetch, and remove URL templates with provider-specific defaults. You can still override any template manually.

For image URLs on your own domain, set up the domain in the dashboard of your CDN first.

## API key

The key is read from the file in `apiKeyPath`. To take it from an environment variable, for example on a CI server, set the name of the variable in `apiKeyEnv`:

```json
{ "apiKeyEnv": "MY_CDN_KEY" }
```

If both fields are set, the variable is used first, and the file when the variable is empty. The format of the key is the same in both cases and depends on the connector.

> **Important**: Add your image folder and API key file to `.gitignore`. `cit init` does it for you:
> ```
> cit-store/
> CIT_API_KEY
> ```
>
> `cit-config.json` contains no API key. Keep it in git if your team or a CI server uses CIT, or ignore it too if you do not want to share your CDN account ID.

## URL Template Syntax

CIT uses specific macros in URL templates to dynamically construct paths. These macros are automatically replaced with runtime values:

- `{UID}` - The unique identifier of the image (typically the CDN ID).
- `{VARIANT}` - The specific variant string requested (e.g., `320`, `public`).
- `{PROJECT}` - Your configured `projectId` (e.g., Cloudflare Account ID, Cloudinary Cloud Name). Works in all templates.
- `{HASH}` - The hash of the widget data, used in the `imsUrlTemplate` to identify an Interactive Media Spot (IMS) descriptor file. For stories it is a path, such as `stories/my-story/start`, so publish the widget folder together with its subfolders.

## Variants

Variants are very important part of the CIT workflow. They are necessary for the adaptive image embed code generation and image size control. CIT uses the convention of the variant names to generate the image URLs, based on the image width.

For example, if you have a variant named `120`, CIT will generate the URL for the image with the width of 120px.

It's a good practice to create variants for the screens with different DPI. For example, you can create a variant for the image with the width of `120` and the DPI of 1.0, and another variant for the image with the width of `240` and the DPI of 2.0.

For Cloudflare Images, variants must be pre-created in the Cloudflare dashboard. For Cloudinary, ImageKit, and Bunny.net, variants are applied dynamically via URL-based transformations.

Names such as `max` or `public` are not sizes. With Cloudflare Images and custom URLs they are used as they are. Cloudinary, ImageKit and Bunny.net have no such names, so CIT uses the URL of the original size for them. If you set your own `imgUrlTemplate` for these CDNs, the names go to your template, and you can set the URL of the original size in `originalUrlTemplate`.
