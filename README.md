[![npm version](https://badge.fury.io/js/cloud-images-toolkit.svg)](https://badge.fury.io/js/cloud-images-toolkit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

# CIT - Cloud Images Toolkit

> This is the documentation of CIT 2.0, which is not released yet. To try the beta, use `cloud-images-toolkit@next` in the commands below. For 1.x, see [the old README](https://github.com/rnd-pro/cloud-images-toolkit/blob/169975d53d1f3e710654576404724e84eadc4dae/README.md).

<img src="./src/ui/static/logo.svg" width="128" alt="CIT - Cloud Images Toolkit">

Images and videos of your web project, managed from your codebase.

Put a file into a folder: CIT uploads it to your CDN, keeps its description and tags in a JSON file in Git, and gives you the code for the page. The dashboard edits images, makes interactive widgets and links them to stories.

![The dashboard with a folder of images, and the preview, the description and the embed code of the selected image](./docs/images/images.webp)

## What you can do

- [Keep a folder and a CDN in sync](./docs/synchronization.md): new, changed and moved files, with old versions. The team shares the collection in Git without storing the images there.
- [Use your CDN](./docs/connectors.md): Cloudflare Images, Cloudinary, ImageKit, Bunny.net, or a connector of your own.
- [Edit images](./docs/image-editing.md): crop, light, color and watermarks, for one image or many. The original stays.
- [Make widgets and stories](./docs/widgets-and-stories.md): galleries, 360 degree views, panoramas and more, linked by hotspots.
- [Publish videos](./docs/videos.md) on YouTube, Bunny Stream or Cloudflare Stream, with covers and subtitles.
- [Make images with AI](./docs/ai-tools.md), and get suggested descriptions and tags.
- [Let AI agents work with the collection](./docs/ai-agents.md): they find and describe images, insert them into pages and create widgets.

## Quick start

CIT needs Node.js 22.15.0 or newer, and works on Linux, macOS and Windows.

1. Run this in the folder of your project. It asks for your CDN, and creates the config and the image folder:

```bash
npx cloud-images-toolkit init
```

2. Save the API key of your CDN as `CIT_API_KEY`. [CDN connectors](./docs/connectors.md) shows its format and the other settings of each CDN.
3. Open the dashboard:

```bash
npx cloud-images-toolkit
```

4. Put images into the `cit-store` folder, or drop them into the dashboard. Select an image and press "Copy embed code".

To use the short command `cit`, install it: `npm install -g cloud-images-toolkit`.

## Documentation

- [Command line](./docs/command-line.md): installation, all commands, Git hook and CI
- [Configuration](./docs/configuration.md): config fields, several collections, API keys, URL templates, image sizes
- [CDN connectors](./docs/connectors.md)
- [Synchronization](./docs/synchronization.md): what is uploaded and when, the data file
- [Image editing](./docs/image-editing.md)
- [Widgets and stories](./docs/widgets-and-stories.md)
- [Videos](./docs/videos.md)
- [AI tools](./docs/ai-tools.md)
- [AI agents](./docs/ai-agents.md): MCP server and skill
- [Troubleshooting](./docs/troubleshooting.md)
- [Update from CIT 1.x](./docs/migration.md)
- [Changelog](./CHANGELOG.md)

## License

MIT License © [rnd-pro.com](https://rnd-pro.com)
