# AI agents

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

The [CIT skill](../skills/cit/SKILL.md) teaches the agent how to work with collections:

```sh
npx skills add rnd-pro/cloud-images-toolkit --skill cit
```

## What an agent can do

- Read: collections, folders and tags, image search, previews, versions of an image, embed code, widgets, stories with their problems, and the report of `cit check`.
- Change: descriptions and tags, uploads of new and changed files from the image folder, downloads, new widgets, new and changed stories. The changes of the data file, widgets and stories are visible in git, so you can review or revert them. An agent does not replace a story that you have changed after it had read it.
- Repair: go back to an old version of an image, and upload images again that are missing on the CDN. A local file with changes that are not uploaded is never replaced by an old version. Old versions are deleted only by you, in the dashboard.
- Videos: find them, read their subtitles, look at the covers, get the player code, write descriptions, tags and subtitle files, upload new videos, and choose a cover. An agent can not change who sees a video, upload a changed file as a new video, or delete a video.
- Delete images, widgets and stories: only if you allow it. A deleted image is gone from the CDN, and pages that use it break. To turn it on for a collection, use "AI agents can delete" in the settings, or add this to its config:

```json
{ "allowAgentDelete": true }
```

- Make images with the [AI tools](./ai-tools.md): only if you allow it, because you pay for each image. Turn on "AI agents can make images" in the settings, or add this to the config of the collection:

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
