# Command line

- `cit` opens the dashboard and uploads new and changed images, and new videos with their subtitles, while it is running.
- `cit init` creates the config, the image folder and the `.gitignore` entries. Existing files keep their content. You can name the CDN, for example `cit init cloudinary`.
- `cit sync` uploads new and changed images, and new videos with their subtitles, and exits.
- `cit mcp` gives an AI agent access to the collections, see [AI agents](./ai-agents.md).
- `cit check` finds problems without changing anything: images that are not uploaded, images that are missing on the CDN, old local files and a damaged sync data file. It requests every image from the CDN, use `cit check --offline` to skip this. The video service is asked about all videos too, see [Lost videos](./videos.md#lost-videos). "Check for problems" in the collection menu of the dashboard does the same check, shows the images and can repair most of the problems.

`cit sync` and `cit check` exit with code 1 if something is wrong, so they can stop a commit or a CI job. Without installation, use `npx cloud-images-toolkit` instead of `cit`, for example `npx cloud-images-toolkit init`.

If the dashboard is open, `cit sync` passes the work to it, so images are not uploaded twice.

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

## Git hook

This `.git/hooks/pre-commit` file uploads new images and adds the updated sync data to the commit. If an upload fails, the commit is stopped:

```sh
#!/bin/sh
npx --no cit sync && git add cit-sync-data.json
```

CIT has to be installed in the project. `--no` stops `npx` from downloading another package with the name `cit`. With a global installation, use `cit sync`.
