[![npm version](https://badge.fury.io/js/cloud-images-toolkit.svg)](https://badge.fury.io/js/cloud-images-toolkit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# CIT - Cloud Images Toolkit

<img src="https://rnd-pro.com/svg/cit/index.svg" width="200" alt="CIT - Cloud Images Toolkit">

A powerful toolkit for managing image collections directly in your codebase, with CDN integration and advanced features.

![CIT Dashboard screenshot](https://rnd-pro.com/idn/f4ec5143-82fd-4dc1-2d76-6c9d7a752000/1024)

## Features

- Automatic synchronization between local images and CDN: new, changed and moved files
- Git-based image collection data tracking and collaboration
- Flat structured cloud data to local folders mapping
- Automatic image sorting for ordered sequences
- Adaptive image embed code generation
- Smart local caching - download cloud images only when needed
- Built-in image management UI application with drag-and-drop uploads
- Interactive widget generation using [Immersive Media Spots (IMS)](https://github.com/rnd-pro/immersive-media-spots):
  - Image galleries
  - Panorama viewers
  - 360° object views
  - And more...
- Interactive stories: widgets linked by hotspots that follow the objects in the pictures, with a map of all scenes and one embed code for the whole story
- Multi-CDN support with built-in connectors:
  - [Cloudflare Images](https://developers.cloudflare.com/images/)
  - [Cloudinary](https://cloudinary.com/)
  - [ImageKit](https://imagekit.io/)
  - [Bunny.net](https://bunny.net/)
- Custom CDN endpoints via URL templates, or your own connector module for any other storage
- [Videos](#videos) on YouTube, Bunny Stream or Cloudflare Stream: put a file into a folder and get the player code for your page
- Data-to-image encoding for the uniform asset control workflow (store your widgets data directly in image CDN)
- Image editing in the dashboard: crop, rotate, straighten, light, color and watermarks, also for many images at once. The original stays, and the edits can be changed later
- [AI tools](#ai-tools): make and change images with Google Gemini and OpenAI, and get suggested descriptions and tags
- MCP server for AI agents: describe images and videos, find them, get the embed code, create widgets and stories, and make images if you allow it

## Coming soon

- Additional tag-based grouping and filtering

## Requirements

- Node.js 22.15.0+
- Linux, macOS or Windows
- npm 10.0.0+

## Quick Start

Run without installing:
```bash
npx cloud-images-toolkit
```

If no config file is found, CIT will offer to create one. See [Command line](#command-line) for the other commands.

## Installation

### Global installation

```bash
npm install -g cloud-images-toolkit
```

Then run from any project directory:
```bash
cit
```

### Local installation

```bash
npm install cloud-images-toolkit
```

Add a script to your `package.json`:
```json
"scripts": {
  "cit": "cit"
}
```

Then:
```bash
npm run cit
```

## Command line

- `cit` opens the dashboard and uploads new and changed images, and new videos with their subtitles, while it is running.
- `cit init` creates the config, the image folder and the `.gitignore` entries. Existing files keep their content. You can name the CDN, for example `cit init cloudinary`.
- `cit sync` uploads new and changed images, and new videos with their subtitles, and exits.
- `cit mcp` gives an AI agent access to the collections, see [AI agents](#ai-agents).
- `cit check` finds problems without changing anything: images that are not uploaded, images that are missing on the CDN, old local files and a damaged sync data file. It requests every image from the CDN, use `cit check --offline` to skip this. The video service is asked about all videos too, see [Lost videos](#lost-videos). "Check for problems" in the collection menu of the dashboard does the same check, shows the images and can repair most of the problems.

`cit sync` and `cit check` exit with code 1 if something is wrong, so they can stop a commit or a CI job. Without installation, use `npx cloud-images-toolkit` instead of `cit`, for example `npx cloud-images-toolkit init`.

If the dashboard is open, `cit sync` passes the work to it, so images are not uploaded twice.

### Git hook

This `.git/hooks/pre-commit` file uploads new images and adds the updated sync data to the commit. If an upload fails, the commit is stopped:

```sh
#!/bin/sh
npx --no cit sync && git add cit-sync-data.json
```

CIT has to be installed in the project. `--no` stops `npx` from downloading another package with the name `cit`. With a global installation, use `cit sync`.

## AI agents

`cit mcp` is an [MCP](https://modelcontextprotocol.io/) server for agents such as Claude Code, Codex or Cursor. For example, you can ask:

> Describe all images in the "team" folder and add tags.

> Find the photo of the red car and insert it into the page.

> Make a gallery from the images of the last trip.

> Make a tour of the workshop from its panoramas, and link them with hotspots.

Add the server to your agent. This is the usual format of the settings, the names of the fields can differ:

```json
{
  "mcpServers": {
    "cit": {
      "command": "npx",
      "args": ["--no", "cit", "mcp"]
    }
  }
}
```

For Claude Code, run this command in the project folder: `claude mcp add cit -- npx --no cit mcp`.

- The example needs CIT installed in the project. With a global installation, the command is `cit` with the argument `mcp`.
- Some agents do not start the server in the project folder. Then use a global installation and add the path of the project as the last argument: `cit mcp /path/to/project`.
- If the API key comes from an environment variable (`apiKeyEnv`), add this variable to the settings of the server. Many agents do not pass their environment on.
- Restart the server after a change in `cit-config.json`.

The [CIT skill](./skills/cit/SKILL.md) teaches the agent how to work with collections:

```sh
npx skills add rnd-pro/cloud-images-toolkit --skill cit
```

### What an agent can do

- Read: collections, folders and tags, image search, previews, embed code, widgets, stories with their problems, and the report of `cit check`.
- Change: descriptions and tags, uploads of new files from the image folder, downloads, new widgets, new and changed stories. The changes of the data file, widgets and stories are visible in git, so you can review or revert them. An agent does not replace a story that you have changed after it had read it.
- Videos: find them, read their subtitles, look at the covers, get the player code, write descriptions, tags and subtitle files, upload new videos, and choose a cover. An agent can not change who sees a video, upload a changed file as a new video, or delete a video.
- Delete images, widgets and stories: only if you allow it. A deleted image is gone from the CDN, and pages that use it break. To turn it on for a collection, use "AI agents can delete" in the settings, or add this to its config:

```json
{ "allowAgentDelete": true }
```

- Make images with the [AI tools](#ai-tools): only if you allow it, because you pay for each image. Turn on "AI agents can make images" in the settings, or add this to the config of the collection:

```json
{
  "ai": {
    "service": "gemini",
    "allowAgents": true,
    "agentImagesPerDay": 20
  }
}
```

The images appear in the AI Tools tab with the mark "by an AI agent". Failed and deleted ones count for the limit too, and collections with the same `folder` have one limit together. The agent can save an image to the collection only as a new one, which uploads it. It can not replace an image or make a new version of it.

The agent does not get API keys from CIT, and its tools write only to the image folder, the widget folder, the folder of the AI tools and the data file. This does not limit an agent that can read your files or run commands in other ways.

The dashboard does not have to be open. If it is, it does the work, so images are not uploaded twice and the page shows changes at once.

## Configuration

You can change the config in the dashboard: open "Settings" in the collection menu. The values are checked before saving, and CIT restarts with them.

To create it, run `cit init`, or add a `cit-config.json` file to your project root. A reference template is included in the package as [`cit-config_REFERENCE.json`](./cit-config_REFERENCE.json):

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

### Multi-Collection Support

CIT supports managing multiple collections simultaneously. Instead of a single object, you can configure `cit-config.json` as an array of collection objects. Each collection will operate independently with its own CDN settings, keys, and paths. A reference for this format can be found in [`cit-config_MULTI_REFERENCE.json`](./cit-config_MULTI_REFERENCE.json).

When the `cdn` field is set, CIT uses a built-in connector that auto-fills upload, fetch, and remove URL templates with provider-specific defaults. You can still override any template manually.

To use custom URLs for your images, you need to enable this feature and configure it in your service provider dashboard.

### API key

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

### URL Template Syntax

CIT uses specific macros in URL templates to dynamically construct paths. These macros are automatically replaced with runtime values:

- `{UID}` — The unique identifier of the image (typically the CDN ID).
- `{VARIANT}` — The specific variant string requested (e.g., `320`, `public`).
- `{PROJECT}` — Your configured `projectId` (e.g., Cloudflare Account ID, Cloudinary Cloud Name). Works in all templates.
- `{HASH}` — The hash of the widget data, used in the `imsUrlTemplate` to identify an Interactive Media Spot (IMS) descriptor file. For stories it is a path, such as `stories/my-story/start`, so publish the widget folder together with its subfolders.

## CDN Connectors

CIT includes built-in connectors for popular image CDN providers. Set the `cdn` field in your config to activate a connector.

### Cloudflare Images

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

### Cloudinary

```json
{ "cdn": "cloudinary" }
```

**API key file** (`CIT_API_KEY`): three values separated by colons:
```
cloud_name:api_key:api_secret
```

The `projectId` is auto-extracted from the cloud name. Variants map to Cloudinary's URL-based width transformations (e.g. variant `320` → `w_320,c_fit,f_auto,q_auto`).

### ImageKit

```json
{ "cdn": "imagekit" }
```

**API key file** (`CIT_API_KEY`): two values separated by a colon:
```
private_key:url_endpoint
```

Example: `your_private_key:https://ik.imagekit.io/your_id`

Variants map to ImageKit's URL-based transformations (e.g. variant `320` → `tr:w-320`).

### Bunny.net

```json
{ "cdn": "bunny" }
```

**API key file** (`CIT_API_KEY`): three values separated by colons:
```
storage_password:storage_zone:pull_zone_url
```

Example: `your-password:my-zone:https://my-zone.b-cdn.net`

Variants map to Bunny Optimizer query parameters (e.g. variant `320` → `?width=320`). Make sure [Bunny Optimizer](https://docs.bunny.net/docs/stream-image-processing) is enabled on your pull zone.

### Custom / No Connector

Omit the `cdn` field and provide all URL templates manually. CIT will use `Bearer` auth with the raw API key:

```json
{
  "projectId": "<YOUR_PROJECT_ID>",
  "imgUrlTemplate": "https://...",
  "uploadUrlTemplate": "https://...",
  "fetchUrlTemplate": "https://...",
  "removeUrlTemplate": "https://..."
}
```

## Videos

A collection can have videos too, on [YouTube](#videos-on-youtube), [Bunny Stream](#videos-on-bunny-stream) or [Cloudflare Stream](#videos-on-cloudflare-stream). They have their own folder and their own data file, images do not change. Choose the service in "Settings", "Video", or add the `video` part to the config of the collection.

- YouTube is free. Pages show its player, and you choose who can see a video: only you, people with the link, or everybody.
- Bunny Stream is paid by storage and traffic. Pages play the videos without a player of another site, so hotspots can be in front of them. Everybody with the address of a video can watch it.
- Cloudflare Stream is paid by stored and watched minutes. It works like Bunny Stream, and a video can also be private. Pages show videos with subtitles in its own player.

A collection uses one video service. You can choose another one later and [move the videos](#move-to-another-video-service).

### Videos on YouTube

```json
{
  "video": {
    "service": "youtube",
    "srcFolder": "./cit-videos/",
    "syncDataPath": "./cit-video-data.json",
    "apiKeyPath": "./CIT_YOUTUBE_KEY"
  }
}
```

Only `service` is required, the other values are the defaults.

CIT uploads videos through your own project in Google Cloud, so your files and your sign-in go only to Google:

1. Create a project in the [Google Cloud console](https://console.cloud.google.com/) and enable "YouTube Data API v3" in its API library.
2. Set up the consent screen for external users, and add your Google account to the test users.
3. Create an OAuth client of the type "Desktop app". Download its JSON file and save it as `CIT_YOUTUBE_KEY` in the project folder.
4. Open the Video tab of the dashboard, press "Connect YouTube" and choose the account of the channel. Do it in a browser on the computer where CIT runs.

After the sign-in CIT adds it to the same file. Everybody who has this file can manage your channel, so keep it and the video folder out of git. `cit init` adds both to `.gitignore`, also for a config that you already have.

- While the project in Google Cloud is in the "Testing" state, the sign-in ends after 7 days, and you connect the channel again. Publish the app there to keep it longer. Google shows a warning about an unverified app then, because only you know this project.
- To upload from a CI server, set the name of an environment variable in `apiKeyEnv` of the `video` part. Its value is the text of the file after the sign-in.
- YouTube allows 100 uploads a day for a project, about 20 subtitle files a day, and videos over 15 minutes only from a verified account. Whether videos are made for kids comes from the settings of your channel.

### Videos on Bunny Stream

```json
{
  "video": {
    "service": "bunny",
    "libraryId": "<LIBRARY_ID>",
    "host": "<YOUR_ZONE>.b-cdn.net"
  }
}
```

The other fields are the same as for YouTube, the default key file is `./CIT_BUNNY_STREAM_KEY`.

1. Create a video library on [bunny.net](https://bunny.net/), in the section "Stream".
2. Switch on "MP4 Fallback" in the encoding settings of the library. Only videos that are uploaded after that get a file for the usual video tag.
3. Copy the library ID and the CDN hostname from the API page of the library to the settings of CIT.
4. Save the API key from the same page as `CIT_BUNNY_STREAM_KEY` in the project folder. This is the key of the library, not of your account.

Everybody who has the key can change and delete the videos of the library, so keep it and the video folder out of git. `cit init` adds both to `.gitignore`. On a CI server, take the key from an environment variable with `apiKeyEnv` of the `video` part.

- There are no private videos. Everybody with the address can watch a video, so do not put files into the folder that nobody should see.
- "Copy embed code" gives the usual `<video>` tag with the cover and the subtitles. Its file is an MP4 with a height of up to 720 pixels. Widgets use the stream with all sizes of the video.
- Without "MP4 Fallback" the code has the player of Bunny Stream instead, and the right panel tells you about it.

### Videos on Cloudflare Stream

```json
{
  "video": {
    "service": "cloudflare",
    "accountId": "<ACCOUNT_ID>",
    "customerSubdomain": "customer-<CODE>.cloudflarestream.com"
  }
}
```

The other fields are the same as for YouTube, the default key file is `./CIT_CLOUDFLARE_STREAM_KEY`.

1. Enable [Stream](https://www.cloudflare.com/products/cloudflare-stream/) in the Cloudflare dashboard.
2. Copy the account ID and the customer subdomain from the Stream page to the settings of CIT.
3. Create an API token with the permission "Stream: Edit" for this account, and save it as `CIT_CLOUDFLARE_STREAM_KEY` in the project folder. A token that has the permission for Cloudflare Images too can be used for both, saved in both files.

Everybody who has the token can change and delete the videos of the account, so keep it and the video folder out of git. `cit init` adds both to `.gitignore`. On a CI server, take the token from an environment variable with `apiKeyEnv` of the `video` part.

- New videos are unlisted. Nobody can watch a private video, pages show an error instead of it. The dashboard plays it from the local file, and has a picture of it only if the video has its own cover.
- "Copy embed code" gives the usual `<video>` tag with an MP4 file. CIT asks Cloudflare to make this file after the processing. Widgets use the stream with all sizes of the video.
- Cloudflare gives subtitles only in the stream and in its own player, so the code of a video with subtitles has this player. The right panel tells you about it.
- A frame becomes the cover of the player too. Cloudflare takes no images, so another image is the cover only in widgets and in the code for your pages.
- CIT does not change the list of allowed sites of a video. If you set one in the Cloudflare dashboard, add the address of the CIT dashboard to watch videos without a local file.

### How videos are uploaded

- A new file in the video folder is uploaded at once. Its title is the name of the file. On YouTube and Cloudflare Stream it is an unlisted video: only people with the link and visitors of your pages can see it. "Who can see it" in the right panel makes it private, on YouTube also public.
- Videos are uploaded one after another. After a lost connection CIT goes on from the same place.
- The service processes a new video, on YouTube for minutes or hours. The dashboard shows it, and the length and the cover appear at the end.
- The services can not replace a video. If you change a file, CIT only marks it. "Upload as new video" in the right panel uploads it with a new link, the old video stays until you delete it.
- YouTube also gets the description and the tags that a video has at the time of the upload. Later changes stay in CIT.
- CIT does not download videos, so keep your own copy of the files.
- "Copy embed code" gives the player for your page, "Copy link" the address of the video on the service.

### Watch a video and choose its cover

A double click opens a video. Its local file is played, so it also works before the end of the processing, for private videos and without the internet.

- Click or drag along the line with frames to see any moment. The left and right arrow keys show the previous and the next frame, with Shift they go one second. Space plays and pauses, M switches the sound.
- "Use this frame" makes the visible frame the cover, "Image..." takes an image of the collection. The frame is saved to the folder `covers` of the image folder and is uploaded to your image CDN like other images.
- The video service gets the cover at once, or after the processing if it does not take it before. A new version of the video keeps the cover.
- YouTube takes own covers only from verified accounts, verify yours at [youtube.com/verify](https://www.youtube.com/verify). The right panel shows the reason if a cover is refused, and "Try again" sends it once more.
- Without a local file, the MP4 file of Bunny Stream or Cloudflare Stream is played in the same way. If there is no such file, and always for YouTube, the player of the service is shown, without single frames and zoom. Private videos can be watched only on YouTube then, and not at all on Cloudflare Stream.

### Videos in widgets and stories

"Video" under "Create widget" in the right panel makes an IMS video widget. Visitors see the cover with a round button, and the video starts after a click.

- Before the click the page loads nothing from YouTube if the video has its own cover. Without one, the widget shows the picture that YouTube has made.
- YouTube does not allow anything in front of its player. In a story, the hotspots of such a scene are on the cover, and the buttons of the story are in a bar above the opened player. When the video ends, the cover comes back.
- With Bunny Stream and Cloudflare Stream the hotspots can appear at any second of the video.
- Safari can ask for a second click in the player of YouTube.
- Private videos do not play on your pages. The player of YouTube also shows an error if your site sends the header `Referrer-Policy: no-referrer`.
- For a YouTube video that is not in the collection, choose "New widget", "Video" in the IMS Widgets tab and paste its link.

### Move to another video service

Choose the other service in the settings and connect it. The Video tab then tells how many videos are still on the old one, and "Move" uploads their local files to the new one. The right panel moves only the selected videos.

- Descriptions, tags, covers and subtitles stay. A changed file is uploaded with its changes.
- Nothing is deleted on the old service. The old video is in "Versions" with a link, and can be removed from this list.
- A video without a local file can not be moved. It has the name of its service on the tile, and you can still play it, get its code, and edit the description and tags. It gets no new covers and subtitles.
- After the move the dashboard names the widgets that still play the old videos and can update their files, also in stories. On YouTube, hotspots with times go to the cover.
- Your pages show the old videos until you replace the code with the new one.
- Private videos of YouTube can be watched by everybody with the address on Bunny Stream. The dashboard warns you before the move. On Cloudflare Stream they stay private, and public videos become unlisted.
- For another channel, library or account of the same service, choose another data file.

### Subtitles

Subtitles are files next to the video, with the same name and the language: `pump-tour.en.vtt` for `pump-tour.mp4`. CIT takes WebVTT (`.vtt`) and SubRip (`.srt`) files, one for each language.

- Put a file into the folder, drop it into the Video tab, or press "Add subtitles" in the right panel. If the name does not tell the language, CIT asks for it.
- The video service gets a new file at once, or after the processing of its video. A changed file goes there by itself when it has not changed for one minute, `cit sync` sends it without waiting. The link of the video stays the same.
- An opened video shows the text over the picture, and blue marks under the frames. A click on a mark goes to its moment, a click on a language shows it, C switches the subtitles on and off. To correct a text, change the file in your editor.
- The trash button deletes the subtitles of a language from the video service and from the disk.
- Subtitles that you have made on YouTube are never replaced. Delete them in YouTube Studio first if you want to use a file for the same language. On the other services your file replaces the subtitles of the same language.
- The usual video tag and the widgets of Bunny Stream name the subtitle files. After a new language, get the code again or save the widget again. On Cloudflare Stream this is needed only after the first subtitles of a video.

The video folder is not in git, also the subtitles in it. To keep only them in git, replace its line in `.gitignore`:

```
cit-videos/**
!cit-videos/**/
!cit-videos/**/*.vtt
!cit-videos/**/*.srt
```

### Lost videos

A video can be deleted on the website of its service, or by the service. "Check for problems" in the collection menu of the Video tab finds such videos, and `cit check` too:

- "Upload again" uploads the local file. The description, tags, cover, subtitles and the choice who can see it stay, but the video gets a new link, so get the code for your pages again.
- Without a local file, the video can only be removed from the collection.
- Private videos of another YouTube channel look the same, because YouTube does not show them. Check the connected channel first.

The same list shows changed video files, so you can upload them as new videos together.

## AI tools

The AI Tools tab makes new images from a text and from images of your collection. The services are Google Gemini (`gemini`) and OpenAI (`openai`), you can use one or both:

```json
{
  "ai": {
    "service": "gemini"
  }
}
```

- `service` - the main one. It suggests descriptions and works for AI agents. In the AI Tools tab you can choose another one for each request, if both have a key
- `folder` - where the new images and their prompts are kept, default: `./cit-ai/`. It can not be inside an image folder, because CIT uploads everything from there
- `language` - of the suggested descriptions and tags, such as `German`. Default: English
- `allowAgents` - AI agents can make images too, see [What an agent can do](#what-an-agent-can-do). Default: `false`
- `agentImagesPerDay` - limit for AI agents, default: 20. Your own requests in the dashboard are not counted
- `gemini`, `openai` - settings of the services. All of them have defaults:

```json
{
  "ai": {
    "service": "gemini",
    "openai": {
      "apiKeyPath": "./CIT_OPENAI_KEY",
      "model": "gpt-image-2.6-sunburst",
      "textModel": "gpt-6-luna"
    }
  }
}
```

- `apiKeyPath` - default: `./CIT_GEMINI_KEY` or `./CIT_OPENAI_KEY`. Or use `apiKeyEnv`, the name of an environment variable
- `model` - for images, default: `gemini-nano-banana-3` or `gpt-image-2.6-sunburst`
- `textModel` - for descriptions and tags, default: `gemini-3.1-flash-lite` or `gpt-6-luna`

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey) or on the [OpenAI platform](https://platform.openai.com/api-keys). Both need billing. OpenAI can also ask you to verify your organization before it makes images.
2. Run `cit init`. It adds the key files and the folder to `.gitignore`, also for a config that you already have.
3. Save the key as `CIT_GEMINI_KEY` or `CIT_OPENAI_KEY` in the project folder.

Everybody who has the key can use it at your expense. It stays on the server of CIT, the dashboard and AI agents do not get it.

- Write what the picture should show, and choose the format, the size and the number of images, up to 4. "+" adds images as references, up to 14 for Google and 16 for OpenAI. OpenAI also has a quality, which changes the price. The price next to "Generate" is an estimate, the service charges for each image. OpenAI publishes no prices for 2K and 4K.
- Without a format, OpenAI makes the picture in the format of the first reference, or a square one.
- The results stay on your computer with their prompts until you delete them. "Save to collection" copies an image to the image folder, and only then it is uploaded to your CDN.
- "Change with AI" in the right panel of the Images tab opens AI Tools with the selected images as references. The originals stay. The result can be saved as a new image, or as a new version of the original: the old picture stays in the list of old versions, and published pages show it until you update their links.
- "Use again" at a request puts its prompt, references and settings back into the right panel. The search finds old prompts.
- "Suggest" in the block "Description and tags" writes a description and tags for the selected image. You can edit them, and they are saved only with "Save". For several images a window shows all suggestions, and you choose which ones are saved. Tags that your collection already has are preferred, new ones are marked with +.
- "Stop" ends the waiting, but the service can still charge for images that it has started.
- The prompt and the references are sent to the chosen service. For suggestions the main service gets the image and the tags of the collection. CIT asks Google not to store the requests, and OpenAI for all requests except new images without references, where it has no such option.
- Google puts an invisible SynthID watermark into all images.

## Synchronization

CIT watches the image folder while it is running and checks it at each start. Files are compared by their content:

- A new image is uploaded. If the CDN already has the same content, this copy is used and nothing is uploaded.
- A changed image is uploaded as a new version, and its entry switches to the new CDN ID. The old copy stays on the CDN, because published pages can still use its URL. Rebuild the pages to show the new version.
- Select a changed image in the dashboard to see its old versions. An opened image can be compared with any of them. You can go back to an old version, this also replaces the local file, or delete the versions that no page uses.
- A file with the name of an existing image can be added in the dashboard too. CIT shows both pictures and asks whether to replace the image or to keep both. Description and tags of a replaced image stay.
- A file that was moved or renamed while CIT is running keeps its CDN image, description and tags. If it was moved while CIT was not running, the new path uses the same CDN image, and the old path stays in the collection until you delete it.
- An image without a local file stays in the collection. Use "Download" in the dashboard to get the file.
- An image that is missing on the CDN can be uploaded again from its local file, see "Check for problems" in the collection menu. Bunny.net gives it the same URL. Other CDNs give a new ID, so rebuild the pages.
- Deleting an image in the dashboard deletes all its versions. A CDN copy that another image uses stays.

### Image editing

Open an image and choose a tool in the left strip:

- "Crop and Rotate", or `C`: proportions, straighten, rotate and mirror.
- "Light and Color", or `L`: a histogram and sliders for light, color, sharpness and blur. "Auto" sets the light sliders for you, and you can change them after it. A double click on a slider returns it to zero.
- "Watermark", or `W`: a text, or an image of the collection, such as your logo in SVG or PNG. Drag it on the picture and resize it by its corners. It snaps to the margins and the middle, and there are buttons for 9 places. "Repeat over the picture" covers the whole picture with it.
- "Compare with the Original", or `O`: a line to drag between the original and the result. The sliders work at the same time.

How the result is saved:

- "Save" uploads the result as a new version in the format of the file, and the old version stays. A local file gets the same content.
- The settings are saved too. Choose a tool again to change them: CIT starts from the original, so the quality does not get worse with each change. "Reset" returns the settings of the opened tool. Without any edits, "Save" returns the original. If you delete the original version, the next edit starts from the saved picture.
- The size and the place of a watermark are a share of the picture, so it looks the same on images of any size. The browser remembers the last watermark of each collection: press "Text" or "Image" in the next image to get it again. If the logo changes later, the saved images keep the old one. To change the edits of an image, CIT needs its logo in the collection.
- "Save as new image" makes another image in the same folder, also in another format. The opened image does not change.
- JPG and PNG files can be saved in any browser. Safari can not save WEBP files, and most browsers can not save AVIF files: there the result can only be saved as a new image. SVG and GIF files can not be edited.
- An edited file has no camera data, such as the place of the photo.
- Light and color need WebGL. All current browsers have it, but it can be turned off.

To give several images the same edits:

- Press "Copy edits" in the right panel of an edited image, or `Cmd+C` (`Ctrl+C`). It also works in the editor, before the image is saved.
- Select other images of the collection and press "Paste to ... images", or `Cmd+V` (`Ctrl+V`). A window shows all results. Choose there what is pasted: crop and rotate, light and color, or the watermark. Nothing is uploaded before you press "Save".
- A pasted part replaces the same part of an image, its other edits stay. Each image starts from its original.
- Images of a format that the browser can not save are skipped, and the window names them. If an image is not saved, the window shows the reason and lets you try again.
- "Back to the originals" removes all edits of the selected images. The edited versions stay in the list of old versions.

Edited images have a small mark next to their names in the list.

### Sync data file

The file from `syncDataPath` belongs to git: it lets the whole team use the same collection without storing images in the repository. Its keys are image paths, sorted alphabetically, so changes in git stay small. Besides the CDN ID, size, description and tags, an image can have:

- `sha256` - hash of the uploaded file.
- `oldVersions` - previous CDN copies of a changed image.
- `edits` - settings of the image editor for a version that was made in it. `source` is the CDN ID of the original.

If somebody else uploaded a new version of an image and you still have the old file, CIT does not replace the new version. It names such images in the server log. "Check for problems" in the collection menu shows all of them and updates the files.

### Update from CIT 1.x

CIT converts the sync data file at the first start: it sorts the images and adds hashes for images with a local file. Other data does not change. The original file is saved next to it with the `.v1-backup` ending, delete it when you do not need it. All members of a team should update CIT at the same time, because CIT 1.x adds images without hashes and in another order.

### Your own connector

Set `cdn` to the path of a JavaScript module, relative to the project folder:

```json
{ "cdn": "./my-cdn.js" }
```

The module has a default export with three required methods:

```js
const API_URL = 'https://api.example.com/images';

export default {
  name: 'My CDN',

  // Optional: checks the format of the key
  parseApiKey(apiKey) {
    if (!apiKey) {
      throw new Error('My CDN needs an API key');
    }
  },

  // Optional: adds default values to the config
  applyDefaults(cfg) {
    cfg.imgUrlTemplate ??= 'https://img.example.com/{UID}?width={VARIANT}';
    cfg.originalUrlTemplate ??= 'https://img.example.com/{UID}';
  },

  async upload({ bytes, fileName }, cfg, request) {
    let response = await request(`${API_URL}?name=${encodeURIComponent(fileName)}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cfg.apiKey}`,
      },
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
      headers: {
        'Authorization': `Bearer ${cfg.apiKey}`,
      },
    }, [404]);
  },
};
```

- `request` works like `fetch`, but throws an error when the CDN refuses the request, and waits when the CDN limits the number of requests. The last argument is a list of statuses that are not errors.
- `upload` also gets `imgPath`, `sha256` and `isIdUsed(cdnId)`. If you make the ID yourself, for example from the file path, use `isIdUsed` to not replace an older version of the image that published pages still use.
- `upload` can return `remoteId` if the CDN API needs another ID than image URLs, and `uploadDate`. `fetchBlob` and `remove` get both IDs.
- The module runs with your rights, like any other code of your project. Use only modules that you trust.
- Restart CIT after a change in the module.

## Variants

Variants are very important part of the CIT workflow. They are necessary for the adaptive image embed code generation and image size control. CIT uses the convention of the variant names to generate the image URLs, based on the image width.

For example, if you have a variant named `120`, CIT will generate the URL for the image with the width of 120px.

It's a good practice to create variants for the screens with different DPI. For example, you can create a variant for the image with the width of `120` and the DPI of 1.0, and another variant for the image with the width of `240` and the DPI of 2.0.

For Cloudflare Images, variants must be pre-created in the Cloudflare dashboard. For Cloudinary, ImageKit, and Bunny.net, variants are applied dynamically via URL-based transformations.

Names such as `max` or `public` are not sizes. With Cloudflare Images and custom URLs they are used as they are. Cloudinary, ImageKit and Bunny.net have no such names, so CIT uses the URL of the original size for them. If you set your own `imgUrlTemplate` for these CDNs, the names go to your template, and you can set the URL of the original size in `originalUrlTemplate`.

## Troubleshooting

### Config not found
CIT looks for `cit-config.json` in the current working directory. Make sure you're running the command from your project root. Run `cit init` to create one.

### API key errors
Ensure your API key file path in `cit-config.json` points to a valid file. The file format depends on your CDN connector — see the [CDN Connectors](#cdn-connectors) section for details.

### Port conflicts
The dashboard uses one port. If `httpPort` from your config is already in use, set another one or remove it, and CIT will use any free port. The `wsPort` option of older versions is not used any more.

### Network access
The dashboard can delete images and change the config, so it is available only on your own computer (`127.0.0.1`). To run CIT in a container, set `"host": "0.0.0.0"` in the config and publish the port only for your computer, for example `-p 127.0.0.1:8081:8081`.

The dashboard itself does not load anything from other servers. The internet is needed only for the images of your CDN, for videos without a local file, for map tiles, and for the preview of widgets that were saved with another IMS version.

### Upload failures
CIT automatically retries failed uploads up to 3 times. When the CDN limits the number of requests, CIT waits as long as the CDN asks for. The status line of the dashboard shows the progress and the number of errors, press it to see the reasons, to repeat failed work or to delete files that can not be uploaded. The same reasons are in the server log. Check your API key and network connection if uploads consistently fail.

### Sync data file is damaged or has git conflicts
CIT shows the reason, and does not upload images or change the file until it is fixed. Resolve the conflicts or restore the file from git, then restart CIT.

### ImageKit images are not displayed
Images uploaded to ImageKit before version 1.4.0 were saved with an ID that does not work in image URLs. If you still have the local files, choose "Check for problems" in the collection menu, then "Upload again" for the images that are missing on the CDN. Delete the old copies in the ImageKit dashboard.

## License

MIT License © [rnd-pro.com](https://rnd-pro.com)
