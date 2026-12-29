# MCP server for AI agents

`cit mcp` is an [MCP](https://modelcontextprotocol.io/) server for AI agents such as Claude Code, Codex or Cursor. For example, you can ask:

> Describe all images in the "team" folder and add tags.

> Find the photo of the red car and insert it into the page.

> Make a gallery from the images of the last trip.

> Make a tour of the workshop from its panoramas, and link them with hotspots.

## Setup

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
- Restart the server after a change in `cit-config.json`. Until then its tools answer with an error.

The server works over the standard input and output and opens no network port. The dashboard does not have to be open. If it is, it does the work, so images are not uploaded twice and the page shows changes at once.

### Skill

The [CIT skill](../skills/cit/SKILL.md) teaches the agent how to work with collections:

```sh
npx skills add rnd-pro/cloud-images-toolkit --skill cit
```

## What you allow

Without extra settings an agent can read the collections, write descriptions and tags, upload and download files, choose video covers, and make widgets and stories. The changes of the data file, widgets and stories are visible in git, so you can review or revert them.

These stay in the dashboard, for you only: deleting old versions of an image, making an AI picture a new version of an image, and changing who sees a video, uploading its changed file or deleting it.

The agent does not get API keys from CIT, and its tools write only to the image folder, the widget folder, the folder of the AI tools and the data file. This does not limit an agent that can read your files or run commands in other ways.

### Deletion

Off by default. A deleted image is gone from the CDN, and pages that use it break. To turn it on for a collection, use "AI agents can delete" in the settings, or add this to its config:

```json
{ "allowAgentDelete": true }
```

### AI pictures

Off by default, because you pay for each picture of the [AI tools](./ai-tools.md). Turn on "AI agents can make images" in the settings, or add this to the config of the collection:

```json
{
  "ai": {
    "service": "gemini",
    "allowAgents": true,
    "agentImagesPerDay": 20
  }
}
```

The pictures appear in the AI Tools tab with the mark "by an AI agent". Failed and deleted ones count for the limit too, and collections with the same `folder` have one limit together.

## Tools

The agent gets the full description of each tool and its inputs from the server. With several collections, each call names one of them, only `cit_collections` and `cit_sync` are for all.

### Find and read

- `cit_collections`: the collections with their folders and settings, and what the agent may change. The first call.
- `cit_overview`: the subfolders of a folder and the tags in it, with the number of images without a description.
- `cit_find_images`: images by words, tag or folder, or only the ones without a description.
- `cit_view_images`: previews of up to 10 images with their data.
- `cit_embed_code`: the HTML code for a page.
- `cit_check`: the report of `cit check`. The CDN is asked only if the agent wants it, because this takes one request per image.

### Images

- `cit_edit_images`: descriptions and tags. If one path is wrong, nothing is changed.
- `cit_sync`: uploads new and changed files of all collections, also new videos and subtitles. To move or rename an image, the agent calls it before and after the move.
- `cit_download`: the original files from the CDN.
- `cit_image_versions`: the current and the old versions of an image, with previews.
- `cit_restore_version`: makes an old version current again. A local file with changes that are not uploaded is not replaced.
- `cit_upload_again`: uploads images that are missing on the CDN from their local files.

### Widgets and stories

- `cit_widgets`: the saved widgets, or one of them with its settings and code.
- `cit_save_widget`: makes a new widget from images, a video or coordinates. A saved widget is never changed.
- `cit_stories`: the stories, or one of them with its scenes, hotspots and problems.
- `cit_save_story`: creates or changes a story. If you have changed the story in the meantime, nothing is saved.

Saving widgets and stories needs `imsDataFolder` in the config of the collection.

### Videos

Only if a collection has a [video service](./videos.md):

- `cit_find_videos`: the same search as for images.
- `cit_view_videos`: covers, subtitles and state of up to 10 videos.
- `cit_video_code`: the code of the player.
- `cit_edit_videos`: descriptions and tags.
- `cit_set_cover`: makes an image of the collection the cover of a video.

### Make pictures

Only if you [allow AI pictures](#ai-pictures):

- `cit_make_images`: asks the [AI service](./ai-tools.md) for new pictures.
- `cit_ai_images`: the pictures of a request, or the last 20 requests.
- `cit_save_ai_image`: saves a picture to the collection as a new image and uploads it. An existing image is never replaced.

### Delete

Only if you [allow deletion](#deletion):

- `cit_delete_images`: deletes images with all their versions from the CDN, the disk and the collection.
- `cit_delete_widget`: deletes a widget, its images stay.
- `cit_delete_story`: deletes a story, its widgets stay.

## Problems

- The agent shows no CIT tools: run `npx --no cit check --offline` in the project folder. It shows errors in the config.
- Tools for videos, AI pictures or deletion are missing: they are off in the config, or the server was not restarted after the change.
- "cit-config.json was changed": restart the server in your agent.
- A long upload runs into the time limit of the agent: it can call `cit_sync` again, finished files are not uploaded twice.

See also [Troubleshooting](./troubleshooting.md).
