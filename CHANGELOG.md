# Changelog

All notable changes to this project will be documented in this file.

## [2.1.1] - 2026-12-29

### Changed
- IMS 1.7.2: a map loads only its tiles from other servers, its styles are now part of the widget

### Security
- IMS 1.7.2: data of a widget or story can no longer run code through links of hotspots and markers, or through the `api` of markers
- "Open in a New Tab" can no longer run code of another package through the type or version of a widget, it shows an error instead

## [2.1.0] - 2026-12-29

### Added
- Videos work with any service or storage: write [your own module](./docs/own-services.md#videos) and set its path in `video.service`
- AI tools work with any AI service: a custom API with the address, key and models of your choice, such as OpenRouter or a program on your computer. For an API that does not work like the one of OpenAI, write [your own module](./docs/own-services.md#ai-tools)
- Settings: the path of your own module for images and for videos has its own field. Before, it could be set only in JSON

### Changed
- Settings: "Own URLs" is now "Custom URLs", as in the [documentation](./docs/connectors.md#custom-urls), which explains the requests that such a service has to support

### Fixed
- Custom URLs: an upload answer without the image ID shows a clear error

## [2.0.3] - 2026-12-29

### Changed
- Logo: the back of the folder has a solid color, so it looks the same on light and dark backgrounds

## [2.0.2] - 2026-12-29

### Changed
- Documentation: setup, permissions and tools for AI agents are on one page, [MCP server](./docs/mcp.md). It replaces `docs/ai-agents.md`, and the README and the agent skill link to it

## [2.0.1] - 2026-12-29

### Changed
- The dashboard needs only one port. `wsPort` is not used any more and can be removed from the config
- The dashboard works without other servers: Symbiote.js, IMS widgets, icons and the logo come from the installed packages
- The settings of all collections are in one window: clear fields with short explanations, and JSON for the rest. It replaces the data editor from `x-boost`, and collections are switched only in the menu of the top row
- The dashboard asks in its own windows. Before a deletion they show the images, where they are deleted from, and the widgets or stories that use them
- Space plays and pauses the images of the folder when an image is opened. Escape or Backspace closes the image
- Images in the sync data file are sorted by path, so changes in git stay small. The file is converted at the first start, and the original is saved with the `.v1-backup` ending. Keys and fields stay the same
- Up to 4 images are uploaded, downloaded or deleted at the same time. Before, uploads went one by one, and downloads and deletions all at once
- Messages in the dashboard are over the images. Several can be seen at once, and errors stay until they are closed
- Saving the settings writes only your own values to the config. Before, default URLs of the connector were added
- `cit` without a config asks for the CDN and creates a complete setup. Without a terminal it exits with an error instead of waiting for an answer
- A second `cit` in the same project shows the address of the open dashboard. Before, both uploaded the same images
- Cloudflare: the path of the local file is saved in the image metadata, as with custom URLs. Before, it was only the file name
- Other projects can use only the commands and the types of the package. Files such as `cloud-images-toolkit/src/node/FolderSync.js` can not be imported any more, use `cit sync` and `cit check` in scripts
- The dashboard returns the data of a collection only at its own address, such as `/sync-data/0.json`. Before, any address with `.json` returned the images of the first collection
- New logo: an opened folder in the yellow of the dashboard
- JSDA-Kit is not installed any more, which makes the installation about a third smaller
- The dashboard is available only on your own computer (`127.0.0.1`). Set the new `host` option to run it in a container
- Bunny.net: new images are stored with their subfolders. Images uploaded before keep their URLs
- An image that is already in the collection is not replaced by a file with the same name. Before, only the local copy changed
- Dependencies: Symbiote.js 3.13.2, IMS 1.7.1, image-size 2.4.0, TypeScript 7

### Added
- Changes are shown at once in all opened dashboards, and the selection is kept
- Changed images are uploaded as a new version. The old CDN copy stays for published pages and is deleted together with the image
- Moved and renamed files keep their CDN image, description and tags
- The same content is uploaded only once
- An old local file does not replace a new version that was uploaded on another computer. "Download remotes" updates such files
- CIT waits when the CDN limits the number of requests
- `cit init` creates the config, the image folder and the `.gitignore` entries
- `cit sync` uploads new and changed images and exits, for git hooks and CI
- `cit check` finds images that are not uploaded or are missing on the CDN, old local files and damaged data
- The dashboard shows the problems that `cit check` finds, and can upload missing images again or update old local files
- Maps open at the place and zoom that you choose: move the map in the editor and press "Use the current view"
- IMS stories: put hotspots on your widgets that open the next ones, try the way of a visitor, and get one embed code. It stays the same when you change the story
- Timeline of a story scene: hotspots appear and disappear at the image or second that you choose. On a spinner they turn with the object: set their place in 3 or more images, and CIT calculates the others. In panoramas, 3D models and maps they stay on their objects
- Map of a story: all scenes and the hotspots between them. Drag a line from one scene to another to make a new hotspot
- The story editor shows what is not complete: scenes that nobody can open, deleted widgets, and hotspots without a place. A scene that has lost its widget can get another one, its hotspots stay
- A story that is changed by an agent or by git is updated in the open editor. Your own changes that are not saved stay
- Image editing in the dashboard: crop, rotate, straighten and mirror. The result is a new version or a new image. The original stays, and the edits can be changed later without a loss of quality
- Light and color of an image: brightness, contrast, highlights, shadows, warmth, saturation, sharpness and blur, with a histogram and an "Auto" button. A line to drag compares the result with the original
- Watermarks: a text or an image of the collection, in any place of the picture or repeated over it. The next image can get the same one with one click
- Copy the edits of an image and paste them to many others. A window shows all results before they are saved, and you choose what is pasted. "Back to the originals" undoes the edits of all selected images
- Videos of a collection, on YouTube: files from a folder are uploaded as unlisted videos, with the progress and the state of the processing. The Video tab has folders, search, descriptions and tags as for images, the visibility, the link and the player code
- An opened video plays its local file: a line with frames, single frames with the arrow keys, and zoom. Without the file the YouTube player is shown
- The cover of a video: a frame of it or an image of the collection. It is saved as an image on your CDN and is sent to YouTube
- Subtitles of a video in many languages, from files next to it such as `pump-tour.en.vtt`. They are shown over the picture and under the line with frames, and new and changed files go to YouTube by themselves
- Widgets and stories with YouTube videos: the cover with its hotspots first, the player after a click, and the cover again at the end. Before a video is deleted, the dashboard names the widgets that use it
- Videos on Bunny Stream, as another service for a collection: pages get the usual `<video>` tag with the cover and the subtitles, and hotspots of a story can appear at any second. It needs only the key of the video library
- Videos on Cloudflare Stream: the usual `<video>` tag with an MP4 file, its own player for videos with subtitles, private and unlisted videos. It needs an API token with the permission "Stream: Edit"
- Videos can be moved from one video service to another, with their descriptions, tags, covers and subtitles. The old ones stay on their service, and widgets and stories are updated when you agree
- "Check for problems" and `cit check` find videos that are lost on the video service. The dashboard can upload them again or remove them from the collection
- AI tools: make images with Google Gemini or OpenAI from a prompt and reference images. The results stay in a local folder with their prompts until you save them to the collection or delete them. It needs your own API key, and the service charges for each image. A collection can use both services, with a choice for each request
- "Change with AI" uses images of the collection as references. The result can be a new image or a new version of the original
- Suggested descriptions and tags for one or many images, in the language of your choice. You check and edit them before they are saved
- Old versions of an image in the dashboard: compare them with the current one, go back to one of them, or delete them
- `cit mcp`: an MCP server that lets AI agents find, describe and upload images, get the embed code, create widgets and stories, go back to an old version of an image, and upload images again that are missing on the CDN. They can also describe and upload videos, add subtitles, choose covers and make widgets from videos. Deletion is off until you set `allowAgentDelete` for a collection, and videos are deleted only by you
- AI agents can make images too, if you turn it on in the settings. The number per day is limited, you see their images and prompts in the AI Tools tab, and they can save them only as new images
- An agent skill in `skills/cit`
- `cit sync` shows the reasons of failed uploads also when the dashboard does the work
- Your own connectors: `cdn` accepts a path to a JavaScript module
- API keys from environment variables: `apiKeyEnv`
- `originalUrlTemplate`: the URL for variants that are not sizes, such as `max`
- Settings with an error are not saved, and the reason is shown at the field. Before, CIT could not start after that
- Keyboard shortcuts for zoom, playing and the image picker. Press `?` in the dashboard to see all of them
- A clear message when the sync data file is damaged, missing or has git conflicts. CIT does not change it until it is fixed

### Security
- Requests to a foreign domain name with a local address are refused
- The browser gets only the config values that the dashboard needs
- Other websites opened in the browser can no longer connect to CIT and change your files, images or config
- Files from the dashboard are saved only to the image folder, and IMS descriptors only to the IMS folder
- `image-size` 2.4.0 has no known infinite loops in image parsers

### Fixed
- Windows: `cit sync` and `cit mcp` find the open dashboard and do not upload the same images a second time
- The server stops when its `cit` command is killed or crashes. Before, it went on in the background
- Saving the settings after a change in a list, such as image variants, no longer replaces the whole collection profile with this list
- Numbers in widget data keep their decimals, for example map coordinates
- Fields of the settings and widgets keep the focus while typing
- Cloudinary, ImageKit: previews, embed code and widgets work with the default URLs. Before, they had `{PROJECT}` instead of your ID
- Cloudinary, ImageKit, Bunny.net: variants such as `max` get a valid URL
- Cloudflare: a message explains that the default URL needs the account hash
- Collections that have only named variants, such as `public`, are displayed
- Panorama widgets work in collections without the `max` variant, and with the default URLs of Cloudinary, ImageKit and Bunny.net
- Saving a widget without `imsDataFolder` in the config shows an error. Before, the dashboard reported success and saved nothing
- Deleting an image no longer breaks other images that use the same CDN copy
- A stopped process does not leave half-written data, config or image files
- CIT starts from any folder with `npx` or a global install, and creates the image folder if there is none
- The dashboard connects to the server when the ports are not set in the config, and stays on the same address after a config change
- CDN errors are no longer taken for success: a refused upload is not saved as uploaded, an error response is not saved as an image, and an image stays in the collection if the CDN did not delete it
- Images are not uploaded twice when files are added during an upload
- Changes made during an upload are not lost
- An invalid message does not stop the server
- Deleting an IMS widget does not delete other widgets with a similar name
- Bunny.net: images with the same name in different folders do not overwrite each other
- ImageKit: images are displayed. Images uploaded before need to be uploaded again, see [Troubleshooting](./docs/troubleshooting.md#imagekit-images-are-not-displayed)
- Several collections: previews, embed code, variants and IMS widgets use the settings and the folder of the active collection
- The info panel shows values instead of `{{...}}` placeholders
- Descriptions, tags and "Copy selection JSON" work for selected folders
- An opened folder does not show files of folders with a similar name
- Files dropped while a filter is set keep their names
- Embed code: `sizes` has no invalid values, quotes in the description do not break the tag
- IMS widgets accept texts in any language

## [1.0.0]

### Added
- `npx cloud-images-toolkit` zero-install support
- Interactive config file creation from reference template
- Config validation with clear error messages on startup

### Fixed
- Race condition in upload process (`processSrcFolder`) — async uploads now execute sequentially
- Race condition in fetch/download — promises properly collected and awaited
- API key no longer exposed to browser client
- Server no longer crashes on malformed WebSocket messages
- Graceful shutdown on `SIGINT` / `SIGTERM`
