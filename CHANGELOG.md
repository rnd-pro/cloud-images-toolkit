# Changelog

All notable changes to this project will be documented in this file.

## [2.0.0] - in progress

### Changed
- The dashboard needs only one port. `wsPort` is not used any more and can be removed from the config
- The dashboard works without other servers: Symbiote.js, IMS widgets, icons and the logo come from the installed packages
- A new editor for collection profiles and widget data replaces the one from `x-boost`

### Added
- Changes are shown at once in all opened dashboards, and the selection is kept

### Security
- Requests to a foreign domain name with a local address are refused

### Fixed
- Saving a collection profile after a change in a list, such as image variants, no longer replaces the whole profile with this list
- Numbers in widget data keep their decimals, for example map coordinates
- The data editor keeps the focus while typing

## [Unreleased]

### Changed
- The dashboard is available only on your own computer (`127.0.0.1`). Set the new `host` option to run it in a container
- Bunny.net: new images are stored with their subfolders. Images uploaded before keep their URLs
- An image that is already in the collection is not replaced by a file with the same name. Before, only the local copy changed
- Dependencies: Symbiote.js 3.13.2, IMS 1.4.1, JSDA-Kit 1.11.1, image-size 2.4.0, TypeScript 7

### Security
- Other websites opened in the browser can no longer connect to CIT and change your files, images or config
- Files from the dashboard are saved only to the image folder, and IMS descriptors only to the IMS folder
- `image-size` 2.4.0 has no known infinite loops in image parsers

### Fixed
- CIT starts from any folder with `npx` or a global install, and creates the image folder if there is none
- The dashboard connects to the server when the ports are not set in the config, and stays on the same address after a config change
- CDN errors are no longer taken for success: a refused upload is not saved as uploaded, an error response is not saved as an image, and an image stays in the collection if the CDN did not delete it
- Images are not uploaded twice when files are added during an upload
- Changes made during an upload are not lost
- An invalid message does not stop the server
- Deleting an IMS widget does not delete other widgets with a similar name
- Bunny.net: images with the same name in different folders do not overwrite each other
- ImageKit: images are displayed. Images uploaded before need to be uploaded again, see the README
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
