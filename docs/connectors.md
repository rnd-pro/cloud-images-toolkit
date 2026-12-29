# CDN Connectors

CIT includes built-in connectors for popular image CDN providers. Choose the service in "Settings", "CDN", or set the `cdn` field in your config. For any other service or storage, write [your own connector](#your-own-connector). A service with the same API as Cloudflare Images needs only its [URLs](#custom-urls).

## Cloudflare Images

```json
{
  "cdn": "cloudflare",
  "projectId": "<ACCOUNT_ID>",
  "imgUrlTemplate": "https://imagedelivery.net/<ACCOUNT_HASH>/{UID}/{VARIANT}"
}
```

The account hash is not the account ID. You can find it in the Cloudflare Images dashboard. For images on your own domain, set its URL in `imgUrlTemplate` instead.

**API key file** (`CIT_API_KEY`): your Cloudflare Images API Bearer token.

**Variants**: must be pre-created in your [Cloudflare Images dashboard](https://developers.cloudflare.com/images/manage-images/serve-images/serve-uploaded-images/). Use [custom domains](https://developers.cloudflare.com/images/manage-images/serve-images/serve-from-custom-domains/) for custom image URLs.

## Cloudinary

```json
{ "cdn": "cloudinary" }
```

**API key file** (`CIT_API_KEY`): three values separated by colons:
```
cloud_name:api_key:api_secret
```

The `projectId` is auto-extracted from the cloud name. Variants map to Cloudinary's URL-based width transformations (e.g. variant `320` becomes `w_320,c_fit,f_auto,q_auto`).

## ImageKit

```json
{ "cdn": "imagekit" }
```

**API key file** (`CIT_API_KEY`): two values separated by a colon:
```
private_key:url_endpoint
```

Example: `your_private_key:https://ik.imagekit.io/your_id`

Variants map to ImageKit's URL-based transformations (e.g. variant `320` becomes `tr:w-320`).

## Bunny.net

```json
{ "cdn": "bunny" }
```

**API key file** (`CIT_API_KEY`): three values separated by colons:
```
storage_password:storage_zone:pull_zone_url
```

Example: `your-password:my-zone:https://my-zone.b-cdn.net`

Variants map to Bunny Optimizer query parameters (e.g. variant `320` becomes `?width=320`). Make sure [Bunny Optimizer](https://docs.bunny.net/docs/stream-image-processing) is enabled on your pull zone.

## Custom URLs

This is only for a service that has the same API as Cloudflare Images, such as a proxy or your own server. For any other API, write [your own connector](#your-own-connector).

Omit the `cdn` field and set all URLs:

```json
{
  "projectId": "<YOUR_PROJECT_ID>",
  "imgUrlTemplate": "https://...",
  "uploadUrlTemplate": "https://...",
  "fetchUrlTemplate": "https://...",
  "removeUrlTemplate": "https://..."
}
```

CIT sends these requests, each with the header `Authorization: Bearer <API key>`:

- Upload: `POST` to `uploadUrlTemplate` with a form. The field `file` is the image, and `metadata` is a JSON text with its `localPath`. The answer is JSON with the ID of the image: `{ "result": { "id": "..." } }`. It can have the date in `result.uploaded`.
- Download: `GET` to `fetchUrlTemplate`. The answer is the file.
- Deletion: `DELETE` to `removeUrlTemplate`. The status 404 is not an error, the image is already deleted.

## Your own connector

A JavaScript module connects any other CDN or storage, see [Your own services](./own-services.md#images).
